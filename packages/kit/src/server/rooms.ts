// Room host: membership, lobby, identity, countdown, persistence and socket wiring.
// Adapted from ../torakkapokeri apps/server/src/runtime.ts at commit 58ce948, without
// computer players, themes, votes or history. Games are reached only through the GameServer contract.
import Fastify, { type FastifyInstance } from "fastify";
import staticFiles from "@fastify/static";
import { Server, type Socket } from "socket.io";
import { randomInt, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { GameError, requireCondition, type Random } from "../index";
import { commandSchema, createRoomSchema, joinSchema, SKIP_AFTER_MS, type Command, type OpenRoomView, type Reply, type RoomView } from "../protocol";
import type { ChoiceContext, GameServer, MatchSeat, Step } from "./contract";
import { Store } from "./store";

interface Member { id: string; name: string; token: string }
interface Room {
	id: string; gameId: string; revision: number; members: Member[]; seated: string[]; ready: string[]; hostId: string;
	countdownAt: number | null; match: unknown; open: boolean; notice: string; lastActivityAt: number;
	/** Each game's own state in this room, by game: its settings and its players' looks. */
	lobbies: Record<string, unknown>;
}
export interface Runtime { app: FastifyInstance; io: Server; store: Store; close: () => Promise<void> }
export interface RuntimeOptions {
	countdownMs?: number;
	now?: () => number;
	random?: Random;
	/** Development and tests only: enables the games' test hooks, such as forced dice. Refused when NODE_ENV=production. */
	testHooks?: boolean;
	/** Folder of the built web app; without it the server answers only its API. */
	webRoot?: string;
}
const ROOM_CODE_FIRST = ["kuohuva", "vaahtoava", "humalainen", "kostea", "ahnas", "janoinen", "hilpea", "kiero", "sumea", "aanekas", "nuhjuinen", "ylpea"] as const;
const ROOM_CODE_SECOND = ["kulmakapakan", "terassin", "tiskin", "nurkkapoydan", "baarin", "klubin", "kellarin", "kuppilan", "pubin", "ravintolan", "kantapaikan", "oluthuoneen"] as const;
const ROOM_CODE_THIRD = ["tuoppi", "alunen", "pullo", "korkki", "vaahto", "kippis", "portsari", "taksi", "laatta", "kantis", "humala", "mallas"] as const;
const roomInactivityMs = 30 * 60 * 1000;
function cryptoRandom(): number { return randomInt(0, 2 ** 32) / 2 ** 32; }
function normalizeName(name: string): string {
	return name.trim().normalize("NFKC").toLocaleLowerCase("fi");
}
const COUNT_WORDS = ["nolla", "yksi", "kaksi", "kolme", "neljä", "viisi", "kuusi"] as const;

/** Actions that only set the sender's own choice to a stated value, or leave, mean the same whatever else changed; two players readying at once must not lose a tap. */
const REVISION_FREE: ReadonlySet<Command["action"]["kind"]> = new Set(["close-lobby", "leave-table", "ready"]);
/** Hosts rooms for `games`; a room created without naming a game plays the first one. */
export async function createRuntime(path: string, games: readonly [GameServer, ...GameServer[]], options: RuntimeOptions = {}): Promise<Runtime> {
	const app = Fastify({ logger: false, bodyLimit: 32768 });
	const io = new Server(app.server, { maxHttpBufferSize: 32768 });
	const store = new Store(path);
	const rooms = new Map<string, Room>();
	const connections = new Map<string, Socket>();
	const now = options.now ?? Date.now;
	const baseRandom = options.random ?? cryptoRandom;
	const countdownMs = options.countdownMs ?? 5000;
	const gamesById = new Map(games.map(game => [game.id, game]));
	const testHooks = Boolean(options.testHooks) && process.env.NODE_ENV !== "production";
	const forcedRandom = new Map<string, number[]>();
	function roomRandom(roomId: string): Random {
		return function () {
			const queue = forcedRandom.get(roomId);
			const value = queue?.shift();
			if (queue && queue.length === 0) { forcedRandom.delete(roomId); }
			return value ?? baseRandom();
		};
	}
	/** Reads a stored room, or returns null when it is empty or no hosted game can play it. */
	function restoreRoom(state: string): Room | null {
		const stored = JSON.parse(state) as Room & Record<string, unknown>;
		if (stored.members.length === 0) { return null; }
		if (!stored.gameId) {
			for (const game of games) {
				const lobby = game.adoptOldRoom?.(stored) ?? null;
				if (lobby === null) { continue; }
				const { id, revision, seated, hostId, open, notice, lastActivityAt } = stored;
				const members = stored.members.map(({ id, name, token }) => ({ id, name, token }));
				return { id, gameId: game.id, revision, members, seated, ready: [], hostId, countdownAt: null, match: stored.game ?? null, open, notice, lastActivityAt, lobbies: { [game.id]: lobby } };
			}
			console.warn(`takahuone: discarded room ${stored.id}, which no game recognizes`);
			return null;
		}
		const game = gamesById.get(stored.gameId);
		if (!game) { console.warn(`takahuone: discarded room ${stored.id}, whose game ${stored.gameId} is not hosted`); return null; }
		stored.lobbies[game.id] = game.restoreLobby(stored.lobbies[game.id]);
		return stored;
	}
	for (const state of store.all()) {
		const room = restoreRoom(state);
		if (!room) { store.delete((JSON.parse(state) as { id: string }).id); continue; }
		room.countdownAt = null; room.ready = []; room.revision++;
		rooms.set(room.id, room); store.save(room.id, JSON.stringify(room));
	}
	function gameOf(room: Room): GameServer { return gamesById.get(room.gameId)!; }
	function lobbyOf(room: Room): unknown { return room.lobbies[room.gameId]; }
	function contextOf(room: Room, personId: string): ChoiceContext {
		return { personId, host: personId === room.hostId, seated: room.seated, playing: room.match !== null };
	}
	function memberIds(room: Room): string[] { return room.members.map(member => member.id); }
	function online(id: string): boolean { return connections.has(id); }
	function save(room: Room, receipt?: { actor: string; commandId: string }): void {
		room.revision++;
		store.save(room.id, JSON.stringify(room), receipt);
		rooms.set(room.id, room);
	}
	function touch(room: Room): void { room.lastActivityAt = now(); }
	function running(room: Room): boolean { return room.match !== null && !gameOf(room).isEnded(room.match); }
	/** Takes the match a game returned, and its notice if it gave one. */
	function advance(room: Room, step: Step<unknown>): void {
		room.match = step.match;
		if (step.notice !== undefined) { room.notice = step.notice; }
	}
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
		rooms.delete(room.id); store.delete(room.id); forcedRandom.delete(room.id);
	}
	function dismiss(personId: string, socket: Socket): void {
		connections.delete(personId);
		socket.emit("lobby-closed");
		socket.disconnect();
	}
	function publicView(room: Room, me: string): RoomView {
		const game = gameOf(room);
		return {
			id: room.id, gameId: room.gameId, revision: room.revision, me, hostId: room.hostId, seats: { min: game.seats.min, max: game.seats.max },
			members: room.members.map(m => ({ id: m.id, name: m.name, online: online(m.id), seated: room.seated.includes(m.id), ready: room.ready.includes(m.id) })),
			countdownAt: room.countdownAt, match: room.match === null ? null : game.viewMatch(room.match, me), running: running(room), lobby: game.viewLobby(lobbyOf(room), contextOf(room, me)),
			readyKey: game.readyKey(lobbyOf(room)), open: room.open, notice: room.notice, serverTime: now()
		};
	}
	function broadcast(room: Room): void {
		for (const member of room.members) { connections.get(member.id)?.emit("state", publicView(room, member.id)); }
	}
	function startMatch(room: Room): void {
		const people = room.seated.map(id => room.members.find(m => m.id === id)!).map(m => ({ id: m.id, name: m.name }));
		room.ready = []; room.countdownAt = null;
		advance(room, gameOf(room).start(randomUUID(), people, lobbyOf(room), roomRandom(room.id), now()));
	}
	function everyoneReady(room: Room): boolean {
		return room.seated.length >= gameOf(room).seats.min && room.seated.every(id => room.ready.includes(id) && online(id));
	}
	function maybeCountdown(room: Room): void {
		if (everyoneReady(room)) { room.countdownAt ??= now() + countdownMs; }
	}
	function seatOf(room: Room, personId: string): MatchSeat | undefined {
		return room.match === null ? undefined : gameOf(room).seatsOf(room.match).find(seat => seat.personId === personId && !seat.removed);
	}
	/** A lobby choice that concerns only its sender, by the game's own account. */
	function isOwnChoice(room: Room, command: Command): boolean {
		if (command.action.kind !== "choice") { return false; }
		const choice = gameOf(room).choiceSchema.safeParse(command.action.choice);
		return choice.success && gameOf(room).ownChoices.has(choice.data.kind);
	}
	function mutate(room: Room, actor: string, command: Command): void {
		const action = command.action;
		const game = gameOf(room);
		const match = room.match;
		const isHost = actor === room.hostId;
		if (action.kind === "ready" || action.kind === "sit" || action.kind === "stand") {
			requireCondition(match === null, "Odota, kunnes isäntä palaa aulaan.");
			if (action.kind === "sit") {
				requireCondition(room.seated.length < game.seats.max && !room.seated.includes(actor), "Paikkaa ei ole vapaana.");
				room.seated.push(actor); room.countdownAt = null;
				game.seat(lobbyOf(room), actor, memberIds(room), room.seated);
			}
			else if (action.kind === "stand") {
				room.seated = room.seated.filter(id => id !== actor); room.ready = room.ready.filter(id => id !== actor); room.countdownAt = null;
				return;
			}
			else {
				requireCondition(room.seated.includes(actor), "Katsoja ei voi ilmoittautua valmiiksi.");
				requireCondition(!action.ready || action.key === undefined || action.key === game.readyKey(lobbyOf(room)), "Isäntä vaihtoi juuri pelimuodon. Katso uusi muoto ja ilmoittaudu uudelleen.");
				room.ready = room.ready.filter(id => id !== actor);
				if (action.ready) { room.ready.push(actor); }
				else { room.countdownAt = null; }
			}
			maybeCountdown(room);
			return;
		}
		if (action.kind === "choice") {
			const choice = game.choiceSchema.safeParse(action.choice);
			requireCondition(choice.success, "Virheellinen toiminto.");
			const result = game.choose(lobbyOf(room), choice.data, contextOf(room, actor));
			if (result.unready) { room.ready = []; room.countdownAt = null; }
			if (result.notice !== undefined) { room.notice = result.notice; }
			return;
		}
		if (action.kind === "set-open") {
			requireCondition(isHost && match === null, "Vain isäntä voi muuttaa aulan näkyvyyttä ennen peliä.");
			room.open = action.open;
			room.notice = action.open ? "Pöytä näkyy nyt avoimien pöytien listalla." : "Pöytä on nyt yksityinen.";
			return;
		}
		if (action.kind === "leave-table") {
			requireCondition(!running(room) || !seatOf(room, actor), "Kesken illan ei lähdetä. Pyydä isäntää lopettamaan peli.");
			const leaving = room.members.find(m => m.id === actor)!;
			room.members = room.members.filter(m => m.id !== actor);
			room.seated = room.seated.filter(id => id !== actor);
			room.ready = room.ready.filter(id => id !== actor);
			for (const [gameId, lobby] of Object.entries(room.lobbies)) { gamesById.get(gameId)?.leave(lobby, actor); }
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
			requireCondition(running(room), "Peli ei ole käynnissä.");
			const seat = seatOf(room, actor);
			requireCondition(seat, "Katsoja ei voi pelata.");
			const move = game.actionSchema.safeParse(action.action);
			requireCondition(move.success, "Virheellinen toiminto.");
			advance(room, game.apply(match, seat.id, move.data, roomRandom(room.id), now()));
			return;
		}
		if (action.kind === "rematch") {
			requireCondition(match !== null && !running(room), "Peli on vielä kesken.");
			requireCondition(isHost, "Vain isäntä voi aloittaa uuden illan.");
			requireCondition(room.seated.length >= game.seats.min, `Uuteen peliin tarvitaan vähintään ${COUNT_WORDS[game.seats.min] ?? game.seats.min} pelaajaa.`);
			startMatch(room);
			return;
		}
		if (action.kind === "lobby") {
			requireCondition(match !== null && !running(room), "Peli on vielä kesken.");
			requireCondition(isHost, "Vain isäntä voi palata aulaan pelin päätyttyä.");
			room.match = null; room.ready = []; room.countdownAt = null;
			room.notice = game.notices.lobby;
			return;
		}
		if (action.kind === "end") {
			requireCondition(isHost, "Vain isäntä voi lopettaa pelin.");
			requireCondition(running(room), "Peli ei ole käynnissä.");
			advance(room, game.end(match, now()));
			return;
		}
		if (action.kind === "skip-turn") {
			requireCondition(isHost, "Vain isäntä voi ohittaa vuoron.");
			requireCondition(running(room), "Peli ei ole käynnissä.");
			requireCondition(game.skipTurn, "Tässä pelissä vuoroa ei voi ohittaa.");
			const active = game.activeSeat(match);
			requireCondition(!online(active.personId) || now() - game.lastActionAt(match) > SKIP_AFTER_MS, "Vuoron voi ohittaa vasta, kun pelaaja on ollut minuutin toimettomana.");
			advance(room, game.skipTurn(match, now()));
			return;
		}
		requireCondition(isHost, "Vain isäntä voi poistaa pelaajan.");
		if (match === null) {
			const target = room.members.find(m => m.id === action.seatId);
			requireCondition(target, "Pelaajaa ei ole pöydässä.");
			requireCondition(target.id !== room.hostId, "Isäntä ei voi poistaa itseään.");
			room.members = room.members.filter(m => m.id !== target.id);
			room.seated = room.seated.filter(id => id !== target.id);
			room.ready = room.ready.filter(id => id !== target.id);
			for (const [gameId, lobby] of Object.entries(room.lobbies)) { gamesById.get(gameId)?.leave(lobby, target.id); }
			room.countdownAt = null;
			room.notice = `${target.name} poistettiin pöydästä.`;
			return;
		}
		requireCondition(running(room), "Palaa aulaan ennen pelaajien poistamista.");
		const seat = game.seatsOf(match).find(s => s.id === action.seatId && !s.removed);
		requireCondition(seat, "Pelaajaa ei ole pelissä.");
		requireCondition(!online(seat.personId), "Voit poistaa vain pelaajan, jonka yhteys on poikki.");
		advance(room, game.removeSeat(match, seat.id, now()));
		room.seated = room.seated.filter(id => id !== seat.personId);
		room.ready = room.ready.filter(id => id !== seat.personId);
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
	app.post("/api/rooms", async function (request, reply) {
		const body = createRoomSchema.safeParse(request.body ?? {});
		const game = body.success ? body.data.gameId === undefined ? games[0] : gamesById.get(body.data.gameId) : undefined;
		if (!game) { return reply.code(400).send({ error: "Tuntematon peli." }); }
		const room: Room = { id: createRoomCode(), gameId: game.id, revision: 0, members: [], seated: [], ready: [], hostId: "", countdownAt: null, match: null, open: true, notice: game.notices.welcome, lastActivityAt: now(), lobbies: { [game.id]: game.newLobby() } };
		save(room); return { id: room.id };
	});
	for (const { testHook } of testHooks ? games : []) {
		if (!testHook) { continue; }
		app.post<{ Body: unknown }>(`/api/test/${testHook.name}`, async function (request, reply) {
			const body = (request.body ?? {}) as Record<string, unknown>;
			const roomId = typeof body.roomId === "string" ? body.roomId : "";
			const values = testHook.values(body);
			if (!rooms.has(roomId) || values.length === 0) { return reply.code(400).send({ error: "Virheellinen testipyyntö." }); }
			forcedRandom.set(roomId, values);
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
						member = { id: randomUUID(), name: data.name, token: randomUUID() };
						gameOf(room).welcome(lobbyOf(room), member.id, memberIds(room), room.seated);
						room.members.push(member);
						if (!running(room) && room.seated.length < gameOf(room).seats.max) { room.seated.push(member.id); room.countdownAt = null; }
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
				if (original.revision !== command.revision && !REVISION_FREE.has(command.action.kind) && !isOwnChoice(original, command)) {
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
				if (room.match !== null) { save(room); return; }
				rooms.delete(room.id); store.delete(room.id);
			}
			catch (error) { console.error(`takahuone: could not record a disconnect in room ${room.id}`, error); }
		});
	});
	const timer = setInterval(function () {
		for (const original of [...rooms.values()]) {
			try {
				if (now() - original.lastActivityAt >= roomInactivityMs) { deleteRoom(original); continue; }
				if (original.countdownAt !== null && original.countdownAt <= now()) {
					const room = structuredClone(original);
					room.countdownAt = null;
					if (room.match === null && everyoneReady(room)) { startMatch(room); }
					touch(room); save(room); broadcast(room);
				}
			}
			catch (error) { console.error(`takahuone: could not update room ${original.id}`, error); }
		}
	}, 250);
	const webRoot = options.webRoot;
	const hasWebApp = webRoot !== undefined && existsSync(webRoot);
	if (hasWebApp) { await app.register(staticFiles, { root: webRoot }); }
	// Unknown API routes and missing game files answer 404; every other unknown path serves the web app, which routes on the client.
	app.setNotFoundHandler(function (request, reply) {
		if (!hasWebApp || request.url.startsWith("/api/") || request.url.startsWith("/games/")) { return reply.code(404).send({ error: "Osoitetta ei löytynyt." }); }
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
