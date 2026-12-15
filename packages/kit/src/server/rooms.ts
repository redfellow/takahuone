// Room host: membership, lobby, identity, countdown, persistence and socket wiring.
// Adapted from ../torakkapokeri apps/server/src/runtime.ts at commit 58ce948, without
// computer players, themes, votes or history. Game rules are reached only through GameAdapter.
import Fastify, { type FastifyInstance } from "fastify";
import staticFiles from "@fastify/static";
import { Server, type Socket } from "socket.io";
import { randomInt, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { GAME_MODES, GameError, requireCondition, type GameMode, type Match, type Random } from "@viela/game";
import { commandSchema, drinkOf, GENTLEMEN, joinSchema, PLAYER_COLOURS, SKIP_AFTER_MS, type Command, type OpenRoomView, type PlayerLook, type Reply, type RoomAction, type RoomView } from "@viela/protocol";
import { gameAdapter, type GameAdapter } from "./game-adapter";
import { Store } from "./store";

interface Member { id: string; name: string; token: string; look: PlayerLook }
interface Room {
	id: string; revision: number; members: Member[]; seated: string[]; ready: string[]; hostId: string;
	countdownAt: number | null; game: Match | null; mode: GameMode; open: boolean; batSignalBackground: boolean; notice: string; lastActivityAt: number;
}
export interface Runtime { app: FastifyInstance; io: Server; store: Store; close: () => Promise<void> }
export interface RuntimeOptions {
	countdownMs?: number;
	now?: () => number;
	random?: Random;
	/** Development/e2e only: enables POST /api/test/dice. Refused when NODE_ENV=production. */
	testDice?: boolean;
	adapter?: GameAdapter;
	/** Folder of the built web app; defaults to apps/web/dist. */
	webRoot?: string;
}
const ROOM_CODE_FIRST = ["kuohuva", "vaahtoava", "humalainen", "kostea", "ahnas", "janoinen", "hilpea", "kiero", "sumea", "aanekas", "nuhjuinen", "ylpea"] as const;
const ROOM_CODE_SECOND = ["kulmakapakan", "terassin", "tiskin", "nurkkapoydan", "baarin", "klubin", "kellarin", "kuppilan", "pubin", "ravintolan", "kantapaikan", "oluthuoneen"] as const;
const ROOM_CODE_THIRD = ["tuoppi", "alunen", "pullo", "korkki", "vaahto", "kippis", "portsari", "taksi", "laatta", "kantis", "humala", "mallas"] as const;
const MAX_SEATED = 6;
const roomInactivityMs = 30 * 60 * 1000;
function cryptoRandom(): number { return randomInt(0, 2 ** 32) / 2 ** 32; }
function normalizeName(name: string): string {
	return name.trim().normalize("NFKC").toLocaleLowerCase("fi");
}
/** Picks the least-used value, preferring values no seated player holds. */
function pickLeastUsed(count: number, seatedTaken: readonly number[], allTaken: readonly number[]): number {
	const candidates = Array.from({ length: count }, (_, value) => value).filter(value => !seatedTaken.includes(value));
	const pool = candidates.length ? candidates : Array.from({ length: count }, (_, value) => value);
	const uses = pool.map(value => allTaken.filter(taken => taken === value).length);
	return pool[uses.indexOf(Math.min(...uses))]!;
}
export function assignLook(seated: readonly PlayerLook[], all: readonly PlayerLook[]): PlayerLook {
	return {
		colour: pickLeastUsed(PLAYER_COLOURS.length, seated.map(look => look.colour), all.map(look => look.colour)),
		gentleman: pickLeastUsed(GENTLEMEN.length, seated.map(look => look.gentleman), all.map(look => look.gentleman))
	};
}
/** Gives `member` a look that no other seated member shares. */
function ensureDistinctLook(room: Room, member: Member): void {
	const others = room.members.filter(candidate => candidate.id !== member.id && room.seated.includes(candidate.id)).map(candidate => candidate.look);
	const clash = others.some(look => look.colour === member.look.colour) || others.some(look => look.gentleman === member.look.gentleman);
	if (clash) { member.look = { ...assignLook(others, room.members.map(candidate => candidate.look)), drink: member.look.drink }; }
}

function avatarChoices(room: Room, actor: string): number[] {
	if (room.game || !room.seated.includes(actor)) { return []; }
	const taken = new Set(room.members.filter(member => member.id !== actor && room.seated.includes(member.id)).map(member => member.look.gentleman));
	return GENTLEMEN.map((_, index) => index).filter(index => !taken.has(index));
}

/** Actions that only set the sender's own choice to a stated value, or leave, mean the same whatever else changed; two players readying at once must not lose a tap. */
const REVISION_FREE: ReadonlySet<RoomAction["kind"]> = new Set(["close-lobby", "leave-table", "ready", "set-avatar", "set-drink"]);
export async function createRuntime(path: string, options: RuntimeOptions = {}): Promise<Runtime> {
	const app = Fastify({ logger: false, bodyLimit: 32768 });
	const io = new Server(app.server, { maxHttpBufferSize: 32768 });
	const store = new Store(path);
	const rooms = new Map<string, Room>();
	const connections = new Map<string, Socket>();
	const now = options.now ?? Date.now;
	const baseRandom = options.random ?? cryptoRandom;
	const countdownMs = options.countdownMs ?? 5000;
	const adapter = options.adapter ?? gameAdapter;
	const testDice = Boolean(options.testDice) && process.env.NODE_ENV !== "production";
	const forcedDice = new Map<string, number[]>();
	function roomRandom(roomId: string): Random {
		return function () {
			const queue = forcedDice.get(roomId);
			const face = queue?.shift();
			if (queue && queue.length === 0) { forcedDice.delete(roomId); }
			return face === undefined ? baseRandom() : (face - 1) / 6 + 0.01;
		};
	}
	for (const state of store.all()) {
		const room = JSON.parse(state) as Room;
		if (room.members.length === 0) { store.delete(room.id); continue; }
		room.batSignalBackground = room.batSignalBackground === true;
		room.mode = GAME_MODES.includes(room.mode) ? room.mode : "classic";
		room.countdownAt = null; room.ready = []; room.revision++;
		rooms.set(room.id, room); store.save(room.id, JSON.stringify(room));
	}
	function online(id: string): boolean { return connections.has(id); }
	function save(room: Room, receipt?: { actor: string; commandId: string }): void {
		room.revision++;
		store.save(room.id, JSON.stringify(room), receipt);
		rooms.set(room.id, room);
	}
	function touch(room: Room): void { room.lastActivityAt = now(); }
	function running(room: Room): boolean { return room.game !== null && !adapter.isEnded(room.game); }
	function createRoomCode(): string {
		const total = ROOM_CODE_FIRST.length * ROOM_CODE_SECOND.length * ROOM_CODE_THIRD.length;
		const start = Math.min(total - 1, Math.floor(baseRandom() * total));
		for (let offset = 0; offset < total; offset++) {
			const value = (start + offset) % total;
			const third = value % ROOM_CODE_THIRD.length;
			const second = Math.floor(value / ROOM_CODE_THIRD.length) % ROOM_CODE_SECOND.length;
			const first = Math.floor(value / (ROOM_CODE_THIRD.length * ROOM_CODE_SECOND.length));
			const code = `${ROOM_CODE_FIRST[first]}-${ROOM_CODE_SECOND[second]}-${ROOM_CODE_THIRD[third]}`;
			if (!rooms.has(code)) { return code; }
		}
		throw new GameError("Kaikki huonekoodit ovat käytössä.");
	}
	function deleteRoom(room: Room): void {
		for (const [memberId, socket] of connections) {
			if (room.members.some(member => member.id === memberId)) { socket.emit("lobby-closed"); socket.disconnect(); connections.delete(memberId); }
		}
		rooms.delete(room.id); store.delete(room.id); forcedDice.delete(room.id);
	}
	function dismiss(personId: string, socket: Socket): void {
		connections.delete(personId);
		socket.emit("lobby-closed");
		socket.disconnect();
	}
	function publicView(room: Room, me: string): RoomView {
		return {
			id: room.id, revision: room.revision, me, hostId: room.hostId,
			members: room.members.map(m => ({ id: m.id, name: m.name, online: online(m.id), seated: room.seated.includes(m.id), ready: room.ready.includes(m.id), look: { ...m.look, drink: drinkOf(m.look) } })),
			avatarChoices: avatarChoices(room, me), countdownAt: room.countdownAt, game: room.game, mode: room.mode, open: room.open, batSignalBackground: room.batSignalBackground, notice: room.notice, serverTime: now()
		};
	}
	function broadcast(room: Room): void {
		for (const member of room.members) { connections.get(member.id)?.emit("state", publicView(room, member.id)); }
	}
	function startMatch(room: Room): void {
		const people = room.seated.map(id => room.members.find(m => m.id === id)!).map(m => ({ id: m.id, name: m.name }));
		room.game = adapter.start(randomUUID(), people, roomRandom(room.id), now(), room.mode);
		room.ready = []; room.countdownAt = null;
		room.notice = "Kippis! Ilta alkaa.";
	}
	function maybeCountdown(room: Room): void {
		if (room.seated.length >= 2 && room.seated.every(id => room.ready.includes(id) && online(id))) { room.countdownAt ??= now() + countdownMs; }
	}
	function seatOf(game: Match, personId: string): { id: string } | undefined {
		return game.seats.find(seat => seat.personId === personId && !seat.removed);
	}
	function mutate(room: Room, actor: string, command: Command): void {
		const action = command.action;
		const game = room.game;
		const isHost = actor === room.hostId;
		if (action.kind === "ready" || action.kind === "sit" || action.kind === "stand") {
			requireCondition(!game, "Odota, kunnes isäntä palaa aulaan.");
			if (action.kind === "sit") {
				requireCondition(room.seated.length < MAX_SEATED && !room.seated.includes(actor), "Paikkaa ei ole vapaana.");
				room.seated.push(actor); room.countdownAt = null;
				ensureDistinctLook(room, room.members.find(m => m.id === actor)!);
			}
			else if (action.kind === "stand") {
				room.seated = room.seated.filter(id => id !== actor); room.ready = room.ready.filter(id => id !== actor); room.countdownAt = null;
				return;
			}
			else {
				requireCondition(room.seated.includes(actor), "Katsoja ei voi ilmoittautua valmiiksi.");
				requireCondition(!action.ready || action.mode === undefined || action.mode === room.mode, "Isäntä vaihtoi juuri pelimuodon. Katso uusi muoto ja ilmoittaudu uudelleen.");
				room.ready = room.ready.filter(id => id !== actor);
				if (action.ready) { room.ready.push(actor); }
				else { room.countdownAt = null; }
			}
			maybeCountdown(room);
			return;
		}
		if (action.kind === "set-avatar") {
			requireCondition(!game && room.seated.includes(actor), "Valitse hahmo istumalla pöytään aulassa.");
			requireCondition(avatarChoices(room, actor).includes(action.gentleman), "Toinen pelaaja valitsi jo tämän hahmon.");
			const member = room.members.find(candidate => candidate.id === actor)!;
			member.look.gentleman = action.gentleman;
			return;
		}
		if (action.kind === "set-drink") {
			// Players may share a drink: it only colours their beer, and the coaster tells them apart.
			requireCondition(!game && room.seated.includes(actor), "Valitse juoma istumalla pöytään aulassa.");
			room.members.find(candidate => candidate.id === actor)!.look.drink = action.drink;
			return;
		}
		if (action.kind === "set-open") {
			requireCondition(isHost && !game, "Vain isäntä voi muuttaa aulan näkyvyyttä ennen peliä.");
			room.open = action.open;
			room.notice = action.open ? "Pöytä näkyy nyt avoimien pöytien listalla." : "Pöytä on nyt yksityinen.";
			return;
		}
		if (action.kind === "set-mode") {
			requireCondition(isHost, "Vain isäntä voi valita pelimuodon.");
			requireCondition(!game, "Pelimuodon voi vaihtaa vain aulassa.");
			if (room.mode === action.mode) { return; }
			// Nobody starts a night under rules they did not agree to.
			room.mode = action.mode; room.ready = []; room.countdownAt = null;
			room.notice = "Isäntä vaihtoi pelimuotoa. Ilmoittaudu uudelleen valmiiksi.";
			return;
		}
		if (action.kind === "set-background") {
			requireCondition(isHost, "Vain isäntä voi vaihtaa taustakuvaa.");
			room.batSignalBackground = action.batSignal;
			return;
		}
		if (action.kind === "leave-table") {
			requireCondition(!running(room) || !seatOf(game!, actor), "Kesken illan ei lähdetä. Pyydä isäntää lopettamaan peli.");
			const leaving = room.members.find(m => m.id === actor)!;
			room.members = room.members.filter(m => m.id !== actor);
			room.seated = room.seated.filter(id => id !== actor);
			room.ready = room.ready.filter(id => id !== actor);
			room.countdownAt = null;
			if (room.hostId === actor) { room.hostId = room.members[0]?.id ?? ""; }
			room.notice = `${leaving.name} lähti kotiin.`;
			return;
		}
		if (action.kind === "close-lobby") {
			requireCondition(isHost, "Vain isäntä voi sulkea pöydän.");
			requireCondition(!running(room), "Peli on käynnissä. Lopeta peli ensin.");
			return;
		}
		if (action.kind === "game") {
			requireCondition(game && running(room), "Peli ei ole käynnissä.");
			const seat = seatOf(game, actor);
			requireCondition(seat, "Katsoja ei voi pelata.");
			const before = game.log.length;
			room.game = adapter.apply(game, seat.id, action.action, roomRandom(room.id), now());
			const ended = room.game.log.slice(before);
			const last = ended.at(-1);
			if (room.game.endReason === "won") { room.notice = `${last?.name ?? ""} on Kapakkakuningas!`; }
			else if (last?.end === "passed-out") { room.notice = `${last.name} sammui.`; }
			else if (last?.end === "taxi") { room.notice = `${last.name} otti taksin.`; }
			return;
		}
		if (action.kind === "rematch") {
			requireCondition(game && !running(room), "Peli on vielä kesken.");
			requireCondition(isHost, "Vain isäntä voi aloittaa uuden illan.");
			requireCondition(room.seated.length >= 2, "Uuteen peliin tarvitaan vähintään kaksi pelaajaa.");
			startMatch(room);
			return;
		}
		if (action.kind === "lobby") {
			requireCondition(game && !running(room), "Peli on vielä kesken.");
			requireCondition(isHost, "Vain isäntä voi palata aulaan pelin päätyttyä.");
			room.game = null; room.ready = []; room.countdownAt = null;
			room.notice = "Uusi ilta, samat janoiset ystävät. Ilmoittaudu valmiiksi.";
			return;
		}
		if (action.kind === "end") {
			requireCondition(isHost, "Vain isäntä voi lopettaa pelin.");
			requireCondition(game && running(room), "Peli ei ole käynnissä.");
			room.game = adapter.end(game, now());
			room.notice = "Isäntä sulki kapakan. Ei kuningasta tänä iltana.";
			return;
		}
		if (action.kind === "skip-turn") {
			requireCondition(isHost, "Vain isäntä voi ohittaa vuoron.");
			requireCondition(game && running(room), "Peli ei ole käynnissä.");
			const active = adapter.activeSeat(game);
			requireCondition(!online(active.personId) || now() - adapter.lastActionAt(game) > SKIP_AFTER_MS, "Vuoron voi ohittaa vasta, kun pelaaja on ollut minuutin toimettomana.");
			room.game = adapter.skipTurn(game, now());
			room.notice = "Vuoro ohitettiin.";
			return;
		}
		requireCondition(isHost, "Vain isäntä voi poistaa pelaajan.");
		if (!game) {
			const target = room.members.find(m => m.id === action.seatId);
			requireCondition(target, "Pelaajaa ei ole pöydässä.");
			requireCondition(target.id !== room.hostId, "Isäntä ei voi poistaa itseään.");
			room.members = room.members.filter(m => m.id !== target.id);
			room.seated = room.seated.filter(id => id !== target.id);
			room.ready = room.ready.filter(id => id !== target.id);
			room.countdownAt = null;
			room.notice = `${target.name} poistettiin pöydästä.`;
			return;
		}
		requireCondition(running(room), "Palaa aulaan ennen pelaajien poistamista.");
		const seat = game.seats.find(s => s.id === action.seatId && !s.removed);
		requireCondition(seat, "Pelaajaa ei ole pelissä.");
		requireCondition(!online(seat.personId), "Voit poistaa vain pelaajan, jonka yhteys on poikki.");
		room.game = adapter.removeSeat(game, seat.id, now());
		room.seated = room.seated.filter(id => id !== seat.personId);
		room.ready = room.ready.filter(id => id !== seat.personId);
		room.notice = room.game.endReason === "too-few-players" ? `${seat.name} poistettiin. Pelaajia ei ole enää tarpeeksi.` : `${seat.name} poistettiin pelistä.`;
	}
	app.get("/api/health", async function () { return { ok: true }; });
	app.get("/api/rooms/open", async function (): Promise<OpenRoomView[]> {
		return [...rooms.values()].filter(room => room.open && room.members.length > 0).sort((a, b) => b.lastActivityAt - a.lastActivityAt).map(function (room) {
			return { id: room.id, hostName: room.members.find(member => member.id === room.hostId)?.name ?? "Tuntematon", seatedCount: room.seated.length, spectatorCount: room.members.length - room.seated.length, playing: running(room) };
		});
	});
	app.get<{ Params: { id: string } }>("/api/rooms/:id", async function (request, reply) {
		if (!rooms.has(request.params.id)) { return reply.code(404).send({ error: "Pöytää ei löytynyt." }); }
		return { id: request.params.id };
	});
	app.post("/api/rooms", async function () {
		const room: Room = { id: createRoomCode(), revision: 0, members: [], seated: [], ready: [], hostId: "", countdownAt: null, game: null, mode: "classic", open: true, batSignalBackground: false, notice: "Tervetuloa kapakkakierrokselle.", lastActivityAt: now() };
		save(room); return { id: room.id };
	});
	if (testDice) {
		app.post<{ Body: unknown }>("/api/test/dice", async function (request, reply) {
			const body = request.body as { roomId?: unknown; dice?: unknown } | null;
			const roomId = typeof body?.roomId === "string" ? body.roomId : "";
			const dice = Array.isArray(body?.dice) ? body.dice.filter((value): value is number => Number.isInteger(value) && value >= 1 && value <= 6) : [];
			if (!rooms.has(roomId) || dice.length === 0) { return reply.code(400).send({ error: "Virheellinen noppapyyntö." }); }
			forcedDice.set(roomId, dice);
			return { ok: true };
		});
	}
	io.on("connection", function (socket) {
		let identity: { roomId: string; personId: string } | null = null;
		let commands = 0;
		let rateWindow = now();
		function replyError(error: unknown, acknowledge: (reply: Reply) => void): void {
			acknowledge({ ok: false, error: error instanceof GameError ? error.message : "Pyyntö epäonnistui. Tarkista tiedot ja yritä uudelleen." });
		}
		socket.on("join", function (input: unknown, acknowledge: (reply: Reply) => void) {
			if (typeof acknowledge !== "function") { return; }
			try {
				requireCondition(!identity, "Olet jo liittynyt pöytään.");
				const parsed = joinSchema.safeParse(input);
				requireCondition(parsed.success, "Anna kelvollinen nimi ja kutsulinkki.");
				const data = parsed.data;
				const existing = rooms.get(data.roomId);
				requireCondition(existing, "Pöytää ei löytynyt. Tarkista kutsulinkki.");
				const room = structuredClone(existing);
				const normalizedName = normalizeName(data.name);
				let member = data.token ? room.members.find(m => m.token === data.token) : undefined;
				let reclaimed = false;
				if (!member) {
					const named = room.members.find(m => normalizeName(m.name) === normalizedName);
					if (named) {
						requireCondition(!online(named.id), "Nimi on jo käytössä.");
						member = named; member.token = randomUUID(); reclaimed = true;
					}
					else {
						const seatedLooks = room.members.filter(m => room.seated.includes(m.id)).map(m => m.look);
						member = { id: randomUUID(), name: data.name, token: randomUUID(), look: assignLook(seatedLooks, room.members.map(m => m.look)) };
						room.members.push(member);
						if (!running(room) && room.seated.length < MAX_SEATED) { room.seated.push(member.id); room.countdownAt = null; }
					}
				}
				if (!room.hostId || !room.members.some(m => m.id === room.hostId)) { room.hostId = member.id; }
				room.notice = reclaimed ? `${member.name} palasi pöytään.` : `${member.name} liittyi seuraan.`;
				touch(room); save(room);
				connections.get(member.id)?.emit("replaced");
				identity = { roomId: room.id, personId: member.id };
				connections.set(member.id, socket);
				acknowledge({ ok: true, token: member.token }); broadcast(room);
			}
			catch (error) { replyError(error, acknowledge); }
		});
		socket.on("command", function (input: unknown, acknowledge: (reply: Reply) => void) {
			if (typeof acknowledge !== "function") { return; }
			try {
				requireCondition(identity && connections.get(identity.personId) === socket, "Paikkasi on käytössä toisella laitteella.");
				if (now() - rateWindow > 1000) { rateWindow = now(); commands = 0; }
				requireCondition(++commands <= 30, "Liian monta toimintoa. Odota hetki.");
				const parsed = commandSchema.safeParse(input);
				requireCondition(parsed.success, "Virheellinen toiminto.");
				const command = parsed.data;
				const original = rooms.get(identity.roomId);
				requireCondition(original, "Pöytää ei löytynyt.");
				if (store.hasReceipt(original.id, identity.personId, command.id)) { acknowledge({ ok: true }); socket.emit("state", publicView(original, identity.personId)); return; }
				if (original.revision !== command.revision && !REVISION_FREE.has(command.action.kind)) {
					socket.emit("state", publicView(original, identity.personId));
					throw new GameError("Tilanne muuttui. Tarkista valinta ja yritä uudelleen.");
				}
				const room = structuredClone(original);
				mutate(room, identity.personId, command);
				touch(room);
				const destroyed = command.action.kind === "close-lobby" || (command.action.kind === "leave-table" && room.members.length === 0);
				save(room, { actor: identity.personId, commandId: command.id });
				acknowledge({ ok: true });
				for (const removed of original.members.filter(m => m.id !== identity!.personId && !room.members.some(kept => kept.id === m.id))) {
					const removedSocket = connections.get(removed.id);
					if (removedSocket) { dismiss(removed.id, removedSocket); }
				}
				if (destroyed) {
					deleteRoom(room);
					if (command.action.kind === "leave-table") { dismiss(identity.personId, socket); }
					return;
				}
				broadcast(room);
				if (command.action.kind === "leave-table") { dismiss(identity.personId, socket); }
			}
			catch (error) { replyError(error, acknowledge); }
		});
		socket.on("disconnect", function () {
			if (!identity || connections.get(identity.personId) !== socket) { return; }
			connections.delete(identity.personId);
			const original = rooms.get(identity.roomId);
			if (!original) { return; }
			const room = structuredClone(original);
			room.ready = room.ready.filter(id => id !== identity!.personId);
			if (room.seated.includes(identity.personId)) { room.countdownAt = null; }
			try {
				if (room.members.some(m => online(m.id))) { touch(room); save(room); broadcast(room); return; }
				if (room.game) { save(room); return; }
				rooms.delete(room.id); store.delete(room.id);
			}
			catch (error) { console.error(`viela-yhdet: could not record a disconnect in room ${room.id}`, error); }
		});
	});
	const timer = setInterval(function () {
		for (const original of [...rooms.values()]) {
			try {
				if (now() - original.lastActivityAt >= roomInactivityMs) { deleteRoom(original); continue; }
				if (original.countdownAt !== null && original.countdownAt <= now()) {
					const room = structuredClone(original);
					room.countdownAt = null;
					if (!room.game && room.seated.length >= 2 && room.seated.every(id => room.ready.includes(id) && online(id))) { startMatch(room); }
					touch(room); save(room); broadcast(room);
				}
			}
			catch (error) { console.error(`viela-yhdet: could not update room ${original.id}`, error); }
		}
	}, 250);
	const webRoot = options.webRoot ?? resolve("apps/web/dist");
	const hasWebApp = existsSync(webRoot);
	if (hasWebApp) { await app.register(staticFiles, { root: webRoot }); }
	// Unknown API routes answer 404; every other unknown path serves the web app, which routes on the client.
	app.setNotFoundHandler(function (request, reply) {
		if (!hasWebApp || request.url.startsWith("/api/")) { return reply.code(404).send({ error: "Osoitetta ei löytynyt." }); }
		return reply.sendFile("index.html");
	});
	return {
		app, io, store, close: async function (): Promise<void> {
			clearInterval(timer);
			await new Promise<void>(function (done) { io.close(function () { done(); }); });
			await app.close(); store.close();
		}
	};
}
