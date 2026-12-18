// Room host: membership, lobby, identity, countdown, persistence and socket wiring.
// Adapted from ../torakkapokeri apps/server/src/runtime.ts. The kit reaches games through the GameServer contract.
import Fastify, { type FastifyInstance } from "fastify";
import staticFiles from "@fastify/static";
import { Server, type Socket } from "socket.io";
import { randomInt, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { GameError, requireCondition, type Random } from "../index";
import { commandSchema, createRoomSchema, joinSchema, SKIP_AFTER_MS, type Command, type GameOption, type OpenRoomView, type Reply, type RoomInfo, type RoomView, type VoteView } from "../protocol";
import type { ChoiceContext, GameServer, MatchSeat, ProfileLook, Step } from "./contract";
import { Store } from "./store";
import type { OwnedResult, ResultOwner } from "./history-store";
import { historyRoutes } from "./history";
import { profileRoutes } from "./profile";
import { accountRoutes, sameOrigin, type AccountOptions } from "./accounts";

interface HumanMember { id: string; name: string; token: string; accountId?: string; guestId?: string; computer?: false }
interface ComputerMember { id: string; name: string; computer: true }
type Member = HumanMember | ComputerMember;
interface Room {
	id: string; gameId: string; revision: number; members: Member[]; seated: string[]; ready: string[]; hostId: string;
	resultOwners?: Record<string, ResultOwner>;
	countdownAt: number | null; match: unknown; open: boolean; notice: string; lastActivityAt: number;
	waitingSeatId: string | null; vote: VoteView | null; promptAt: number | null;
	/** Each game's own state in this room, by game: its settings and its players' looks. */
	lobbies: Record<string, unknown>;
	/** For each game the room has left, who was a member then. Those who joined later get a look when the room returns to it. */
	lobbyMembers?: Record<string, string[]>;
}
export interface Runtime { app: FastifyInstance; io: Server; store: Store; close: () => Promise<void> }
export interface RuntimeOptions {
	accounts?: AccountOptions;
	countdownMs?: number;
	/** Sets the pace of computer players in every game, in place of the games' own. */
	computerDelayMs?: number;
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
/** How long a computer player waits before each action when neither the deployment nor the game says otherwise. */
const COMPUTER_DELAY_MS = 4300;
const roomInactivityMs = 30 * 60 * 1000;
function cryptoRandom(): number { return randomInt(0, 2 ** 32) / 2 ** 32; }
function normalizeName(name: string): string {
	return name.trim().normalize("NFKC").toLocaleLowerCase("fi");
}
const COUNT_WORDS = ["nolla", "yksi", "kaksi", "kolme", "neljä", "viisi", "kuusi"] as const;

/**
 * Actions that mean the same whatever else changed. Some set the sender's own choice to a stated value, or leave; two players readying at once must not lose a tap.
 * Others are the host's answers to a question that stays open while the others play on: ending the match, returning to the lobby and removing the person named.
 */
const REVISION_FREE: ReadonlySet<Command["action"]["kind"]> = new Set(["close-lobby", "end", "leave-table", "lobby", "ready", "remove"]);
/** Hosts rooms for the registered games. */
export async function createRuntime(path: string, games: readonly [GameServer, ...GameServer[]], options: RuntimeOptions = {}): Promise<Runtime> {
	const app = Fastify({ logger: false, bodyLimit: 32768 });
	const io = new Server(app.server, { maxHttpBufferSize: 32768 });
	const store = new Store(path);
	const rooms = new Map<string, Room>();
	const pendingResults = new WeakMap<Room, OwnedResult[]>();
	const connections = new Map<string, Socket>();
	const now = options.now ?? Date.now;
	const accounts = accountRoutes(app, store.accounts, now, options.accounts);
	historyRoutes(app, store.history, accounts, now);
	profileRoutes(app, store.accounts, accounts);
	const protectedSockets = new Map<Socket, string>();
	const baseRandom = options.random ?? cryptoRandom;
	const countdownMs = options.countdownMs ?? 5000;
	const computerTimers = new Map<string, NodeJS.Timeout>();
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
				const members = stored.members.filter(member => !member.computer).map(({ id, name, token }) => ({ id, name, token }));
				return { id, gameId: game.id, revision, members, seated, ready: [], hostId, countdownAt: null, match: stored.game ?? null, waitingSeatId: null, vote: null, promptAt: null, open, notice, lastActivityAt, lobbies: { [game.id]: lobby }, lobbyMembers: {} };
			}
			console.warn(`takahuone: discarded room ${stored.id}, which no game recognizes`);
			return null;
		}
		const game = gamesById.get(stored.gameId);
		if (!game) { console.warn(`takahuone: discarded room ${stored.id}, whose game ${stored.gameId} is not hosted`); return null; }
		// Every hosted game's state is brought up to date, so the host can change back to a game the room left before the restart.
		for (const [id, lobby] of Object.entries(stored.lobbies)) {
			const hosted = gamesById.get(id);
			if (hosted) { stored.lobbies[id] = hosted.restoreLobby(lobby); }
		}
		stored.lobbyMembers ??= {};
		return stored;
	}
	for (const state of store.all()) {
		const room = restoreRoom(state);
		if (!room) { store.delete((JSON.parse(state) as { id: string }).id); continue; }
		room.countdownAt = null; room.ready = []; room.vote = null;
		room.waitingSeatId = running(room) ? room.waitingSeatId ?? null : null;
		room.promptAt = running(room) && gameOf(room).replacement ? now() : null;
		room.revision++;
		rooms.set(room.id, room); store.save(room.id, JSON.stringify(room));
	}
	function gameOf(room: Room): GameServer { return gamesById.get(room.gameId)!; }
	const gameOptions: GameOption[] = games.map(game => ({ id: game.id, seats: { min: game.seats.min, max: game.seats.max }, computers: game.computers !== undefined }));
	/** The game's own ready key behind the game's identifier, so a ready mark made for another game never matches. */
	function readyKeyOf(room: Room): string { return `${room.gameId}:${gameOf(room).readyKey(lobbyOf(room))}`; }
	function lobbyOf(room: Room): unknown { return room.lobbies[room.gameId]; }
	function contextOf(room: Room, personId: string): ChoiceContext {
		const context: ChoiceContext = { personId, host: personId === room.hostId, seated: room.seated, playing: room.match !== null, countdownAt: room.countdownAt };
		const member = room.members.find(candidate => candidate.id === personId);
		const coasterId = member && !member.computer && member.accountId ? store.accounts.profile(member.accountId)?.coasterId : null;
		return coasterId ? { ...context, coasterId } : context;
	}
	function memberIds(room: Room): string[] { return room.members.map(member => member.id); }
	function online(id: string): boolean { return connections.has(id); }
	function computerAt(room: Room, id: string): boolean { return room.members.some(member => member.id === id && member.computer); }
	function memberOnline(room: Room, id: string): boolean { return online(id) || computerAt(room, id); }
	function save(room: Room, receipt?: { actor: string; commandId: string }): void {
		room.revision++;
		store.save(room.id, JSON.stringify(room), receipt, pendingResults.get(room));
		pendingResults.delete(room);
		rooms.set(room.id, room);
	}
	function touch(room: Room): void { room.lastActivityAt = now(); }
	function running(room: Room): boolean { return room.match !== null && !gameOf(room).isEnded(room.match); }
	function computerPrompt(room: Room): string | null {
		const game = gameOf(room);
		if (!game.computers || !running(room)) { return null; }
		return game.replacement?.promptKey(room.match) ?? game.activeSeat(room.match).id;
	}
	/** Record a finish as part of the same room write that persists the final move. */
	function advance(room: Room, step: Step<unknown>): void {
		const game = gameOf(room);
		const previous = room.match;
		const wasRunning = running(room);
		const previousPrompt = wasRunning ? game.replacement?.promptKey(previous) : undefined;
		room.match = step.match;
		if (step.notice !== undefined) { room.notice = step.notice; }
		if (game.isEnded(step.match)) {
			if (wasRunning || previous === null) {
				game.history?.record(lobbyOf(room), step.match);
				const result = game.matchResult?.(step.match);
				const owners = room.resultOwners;
				if (result && owners) {
					const entries: OwnedResult[] = [];
					for (const player of result.participants) {
						const owner = owners[player.personId];
						if (!owner?.accountId && !owner?.guestId) { continue; }
						const opponents = result.participants.filter(other => other.personId !== player.personId).map(function (other) {
							return { name: other.name, computer: owners[other.personId]?.computer === true };
						});
						entries.push({ owner, result: { matchId: result.matchId, gameId: game.id, endedAt: result.endedAt, outcome: player.outcome, opponents } });
					}
					pendingResults.set(room, entries);
				}
				delete room.resultOwners;
			}
			room.vote = null; room.waitingSeatId = null; room.promptAt = null;
		}
		else if (game.replacement && game.replacement.promptKey(step.match) !== previousPrompt) { room.promptAt = now(); }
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
	function clearComputerTimer(roomId: string): void {
		const timer = computerTimers.get(roomId);
		if (timer !== undefined) { clearTimeout(timer); computerTimers.delete(roomId); }
	}
	function deleteRoom(room: Room): void {
		clearComputerTimer(room.id);
		rooms.delete(room.id); store.delete(room.id); forcedRandom.delete(room.id);
		for (const member of room.members) {
			const socket = connections.get(member.id);
			if (socket) { dismiss(member.id, socket); }
		}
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
			members: room.members.map(function (member) {
				const seated = room.seated.includes(member.id);
				const computer = member.computer === true;
				return {
					id: member.id, name: member.name, online: computer || online(member.id), seated, computer,
					ready: computer ? seated && room.match === null : room.ready.includes(member.id)
				};
			}),
			countdownAt: room.countdownAt, match: room.match === null ? null : game.viewMatch(room.match, me), running: running(room), lobby: game.viewLobby(lobbyOf(room), contextOf(room, me)),
			readyKey: readyKeyOf(room), open: room.open, notice: room.notice, serverTime: now(),
			waitingSeatId: room.waitingSeatId, vote: room.vote, promptAt: room.promptAt, games: gameOptions
		};
	}
	function broadcast(room: Room): void {
		for (const member of room.members) {
			const socket = connections.get(member.id);
			if (!socket) { continue; }
			const owner = protectedSockets.get(socket);
			if (!owner || accounts.session(socket.handshake.headers.cookie) === owner) { socket.emit("state", publicView(room, member.id)); }
		}
	}
	function profileLook(member: Member | undefined): ProfileLook | undefined {
		if (!member || member.computer || !member.accountId) { return undefined; }
		const profile = store.accounts.profile(member.accountId);
		const selected = profile?.look;
		return selected === "custom" ? { coasterId: profile?.coasterId ?? undefined } : { builtin: selected };
	}
	function resultOwner(member: Member): ResultOwner {
		return member.computer ? { computer: true } : { accountId: member.accountId, guestId: member.guestId };
	}
	function startMatch(room: Room): void {
		const seated = room.seated.map(id => room.members.find(member => member.id === id)!);
		const people = seated.map(member => ({ id: member.id, name: member.name }));
		room.resultOwners = Object.fromEntries(seated.map(member => [member.id, resultOwner(member)]));
		room.ready = []; room.countdownAt = null; room.match = null;
		advance(room, gameOf(room).start(randomUUID(), people, lobbyOf(room), roomRandom(room.id), now()));
	}
	function everyoneReady(room: Room): boolean {
		return room.seated.length >= gameOf(room).seats.min
			&& room.seated.every(id => computerAt(room, id) || (room.ready.includes(id) && online(id)));
	}
	function maybeCountdown(room: Room): void {
		if (everyoneReady(room)) { room.countdownAt ??= now() + countdownMs; }
	}
	function seatOf(room: Room, personId: string): MatchSeat | undefined {
		return room.match === null ? undefined : gameOf(room).seatsOf(room.match).find(seat => seat.personId === personId && !seat.removed);
	}
	function play(room: Room, personId: string, action: unknown): void {
		requireCondition(running(room), "Peli ei ole käynnissä.");
		requireCondition(room.waitingSeatId === null, "Odotetaan korvaavaa pelaajaa.");
		const seat = seatOf(room, personId);
		requireCondition(seat, "Katsoja ei voi pelata.");
		const game = gameOf(room);
		const move = game.actionSchema.safeParse(action);
		requireCondition(move.success, "Virheellinen toiminto.");
		advance(room, game.apply(room.match, seat.id, move.data, roomRandom(room.id), now()));
		if (room.vote?.seatId === seat.id && game.replacement?.isResponse(move.data)) { room.vote = null; }
	}
	function scheduleComputerTurn(room: Room, restart = false): void {
		const computers = gameOf(room).computers;
		const canPlay = computers && room.waitingSeatId === null && running(room);
		if (restart || !canPlay) { clearComputerTimer(room.id); }
		if (!canPlay || computerTimers.has(room.id)) { return; }
		const active = gameOf(room).activeSeat(room.match);
		const predicting = room.members.some(member => member.computer && seatOf(room, member.id) && computers.prediction?.(room.match, member.id) != null);
		if (!computerAt(room, active.personId) && !predicting) { return; }
		const roomId = room.id;
		const timer = setTimeout(function () {
			computerTimers.delete(roomId);
			const original = rooms.get(roomId);
			if (!original || original.waitingSeatId !== null || !running(original)) { return; }
			try {
				const next = structuredClone(original);
				let changed = false;
				for (const member of next.members) {
					if (!member.computer || !seatOf(next, member.id)) { continue; }
					const prediction = computers.prediction?.(next.match, member.id);
					if (prediction == null) { continue; }
					play(next, member.id, prediction);
					changed = true;
					if (!running(next)) { break; }
				}
				if (running(next)) {
					const required = gameOf(next).activeSeat(next.match);
					if (computerAt(next, required.personId) && (computers.notBefore?.(next.match) ?? 0) <= now()) {
						play(next, required.personId, computers.action(next.match, required.personId));
						changed = true;
					}
				}
				// The wait may have grown since the timer was set.
				if (!changed) { scheduleComputerTurn(original); return; }
				touch(next); save(next); broadcast(next); scheduleComputerTurn(next);
			}
			catch (error) { console.error(`takahuone: computer action failed in room ${roomId}`, error); }
		}, Math.max(options.computerDelayMs ?? computers.delayMs ?? COMPUTER_DELAY_MS, predicting ? 0 : (computers.notBefore?.(room.match) ?? 0) - now()));
		computerTimers.set(roomId, timer);
	}
	function requestSeat(room: Room, actor: string, seatId: string): void {
		const game = gameOf(room);
		requireCondition(game.replacement && running(room) && !seatOf(room, actor) && !room.vote, "Paikkapyyntö ei ole nyt mahdollinen.");
		const target = game.seatsOf(room.match).find(seat => seat.id === seatId && !seat.removed);
		requireCondition(target, "Paikkaa ei ole.");
		const idle = game.activeSeat(room.match).id === seatId && room.promptAt !== null && now() - room.promptAt > SKIP_AFTER_MS;
		requireCondition(!computerAt(room, target.personId) && (!online(target.personId) || idle), "Pelaaja ei ole poissa.");
		const voters = room.seated.filter(id => id !== target.personId && online(id));
		requireCondition(voters.length, "Paikan vaihto tarvitsee pelaajan hyväksynnän.");
		room.vote = { seatId, requesterId: actor, voters, approvals: [], rejected: [] };
		room.notice = `${room.members.find(member => member.id === actor)!.name} pyytää pelaajan ${target.name} paikkaa.`;
	}
	function voteOnSeat(room: Room, actor: string, approve: boolean): void {
		const game = gameOf(room);
		const vote = room.vote;
		requireCondition(game.replacement && vote && vote.voters.includes(actor), "Et voi äänestää tässä pyynnössä.");
		vote.approvals = vote.approvals.filter(id => id !== actor);
		vote.rejected = vote.rejected.filter(id => id !== actor);
		(approve ? vote.approvals : vote.rejected).push(actor);
		const majority = Math.floor(vote.voters.length / 2) + 1;
		if (vote.approvals.length >= majority) {
			const person = room.members.find(member => member.id === vote.requesterId)!;
			const old = game.seatsOf(room.match).find(seat => seat.id === vote.seatId)!;
			const step = game.replacement.replace(room.match, old.id, { id: person.id, name: person.name }, now());
			if (room.resultOwners) { room.resultOwners[person.id] ??= resultOwner(person); }
			advance(room, step);
			room.seated = room.seated.map(id => id === old.personId ? person.id : id);
			room.waitingSeatId = null; room.vote = null; room.promptAt = now();
			room.notice = `${person.name} otti pelaajan ${old.name} paikan.`;
		}
		else if (vote.rejected.length > vote.voters.length - majority) {
			room.vote = null;
			room.notice = "Paikkapyyntö hylättiin.";
		}
	}
	function addComputer(room: Room): void {
		const game = gameOf(room);
		const computers = game.computers;
		requireCondition(computers, "Tähän peliin ei voi lisätä tietokonepelaajia.");
		requireCondition(room.seated.length < game.seats.max, "Kaikki paikat ovat jo täynnä.");
		const names = new Set(room.members.map(member => normalizeName(member.name)));
		const available = computers.names.filter(name => !names.has(normalizeName(name)));
		let name = available[Math.min(available.length - 1, Math.floor(baseRandom() * available.length))];
		if (name === undefined) {
			let index = 1;
			do { name = computers.fallbackName(index++); } while (names.has(normalizeName(name)));
		}
		const id = randomUUID();
		game.welcome(lobbyOf(room), id, memberIds(room), room.seated);
		room.members.push({ id, name, computer: true });
		room.seated.push(id); room.countdownAt = null;
		room.notice = `${name} lisättiin pöytään.`;
	}
	/** Drops a person who left from every game's state in the room. */
	function forget(room: Room, personId: string): void {
		for (const [gameId, lobby] of Object.entries(room.lobbies)) { gamesById.get(gameId)?.leave(lobby, personId); }
	}
	function listNames(names: readonly string[]): string {
		return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ja ${names.at(-1)!}`;
	}
	/**
	 * Moves the room to another game. Seats are trimmed to what that game allows, and its lobby state is created or picked up where the room left it.
	 * Members who joined meanwhile get a look as if they had just joined, then everyone seated settles clashes in the order they sat down.
	 */
	function changeGame(room: Room, next: GameServer): void {
		const notices = ["Isäntä vaihtoi peliä. Ilmoittaudu uudelleen valmiiksi."];
		room.lobbyMembers = { ...room.lobbyMembers, [room.gameId]: memberIds(room) };
		const computers = next.computers ? [] : room.members.filter(member => member.computer);
		if (computers.length > 0) {
			room.members = room.members.filter(member => !member.computer);
			room.seated = room.seated.filter(id => room.members.some(member => member.id === id));
			for (const computer of computers) { forget(room, computer.id); }
			notices.push(computers.length === 1 ? `Tietokonepelaaja ${computers[0]!.name} lähti, koska tässä pelissä ei ole tietokonepelaajia.` : `Tietokonepelaajat ${listNames(computers.map(computer => computer.name))} lähtivät, koska tässä pelissä ei ole tietokonepelaajia.`);
		}
		const standing = room.seated.slice(next.seats.max);
		if (standing.length > 0) {
			room.seated = room.seated.slice(0, next.seats.max);
			const names = listNames(standing.map(id => room.members.find(member => member.id === id)!.name));
			notices.push(`${names} ${standing.length === 1 ? "siirtyi" : "siirtyivät"} katsomoon, koska pöytään mahtuu ${COUNT_WORDS[next.seats.max] ?? next.seats.max}.`);
		}
		room.ready = []; room.countdownAt = null;
		room.gameId = next.id;
		const stored = room.lobbies[next.id];
		const lobby = stored === undefined ? next.newLobby() : stored;
		room.lobbies[next.id] = lobby;
		const before = stored === undefined ? [] : room.lobbyMembers[next.id] ?? [];
		delete room.lobbyMembers[next.id];
		const members = memberIds(room);
		for (const id of before.filter(id => !members.includes(id))) { next.leave(lobby, id); }
		const known = members.filter(id => before.includes(id));
		for (const id of members.filter(id => !before.includes(id))) {
			next.welcome(lobby, id, known, room.seated.filter(seated => known.includes(seated)), profileLook(room.members.find(member => member.id === id)));
			known.push(id);
		}
		room.seated.forEach(function (id, index) { next.seat(lobby, id, members, room.seated.slice(0, index + 1)); });
		room.notice = notices.join(" ");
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
				if (action.ready && action.key !== undefined && action.key !== readyKeyOf(room)) {
					const key = action.key;
					requireCondition(!games.some(other => other.id !== room.gameId && key.startsWith(`${other.id}:`)), "Isäntä vaihtoi juuri peliä. Katso uusi peli ja ilmoittaudu uudelleen.");
					throw new GameError("Isäntä vaihtoi juuri pelimuodon. Katso uusi muoto ja ilmoittaudu uudelleen.");
				}
				room.ready = room.ready.filter(id => id !== actor);
				if (action.ready) { room.ready.push(actor); }
				else { room.countdownAt = null; }
			}
			maybeCountdown(room);
			return;
		}
		if (action.kind === "add-computer") {
			requireCondition(isHost && match === null, "Vain isäntä voi lisätä tietokonepelaajan ennen peliä.");
			addComputer(room);
			return;
		}
		if (action.kind === "request-seat") { requestSeat(room, actor, action.seatId); return; }
		if (action.kind === "vote") { voteOnSeat(room, actor, action.approve); return; }
		if (action.kind === "set-game") {
			requireCondition(isHost, "Vain isäntä voi vaihtaa peliä.");
			requireCondition(match === null, "Peliä voi vaihtaa vain aulassa. Palaa ensin aulaan.");
			const next = gamesById.get(action.gameId);
			requireCondition(next, "Tätä peliä ei ole tarjolla.");
			requireCondition(next.id !== room.gameId, "Tämä peli on jo valittu.");
			changeGame(room, next);
			return;
		}
		if (action.kind === "choice") {
			const choice = game.choiceSchema.safeParse(action.choice);
			requireCondition(choice.success, "Virheellinen toiminto.");
			const result = game.choose(lobbyOf(room), choice.data, contextOf(room, actor), match);
			if (result.match !== undefined) { room.match = result.match; }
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
			forget(room, actor);
			room.countdownAt = null;
			if (room.vote?.requesterId === actor) { room.vote = null; }
			if (room.hostId === actor) { room.hostId = room.members.find(member => !member.computer)?.id ?? ""; }
			room.notice = `${leaving.name} lähti kotiin.`;
			return;
		}
		if (action.kind === "close-lobby") {
			requireCondition(isHost, "Vain isäntä voi sulkea pöydän.");
			requireCondition(!running(room), "Peli on käynnissä. Lopeta peli ensin.");
			return;
		}
		if (action.kind === "game") { play(room, actor, action.action); return; }
		if (action.kind === "rematch") {
			requireCondition(match !== null && !running(room), "Peli on vielä kesken.");
			requireCondition(isHost, "Vain isäntä voi aloittaa uuden illan.");
			requireCondition(room.seated.length >= game.seats.min, `Uuteen peliin tarvitaan vähintään ${COUNT_WORDS[game.seats.min] ?? game.seats.min} pelaajaa.`);
			startMatch(room);
			return;
		}
		if (action.kind === "lobby") {
			requireCondition(match !== null && (action.endRunning || !running(room)), "Peli on vielä kesken.");
			requireCondition(isHost, "Vain isäntä voi palata aulaan.");
			if (running(room)) { advance(room, game.end(match, now())); }
			room.match = null; delete room.resultOwners; room.ready = []; room.countdownAt = null; room.promptAt = null;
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
			requireCondition(room.waitingSeatId === null, "Odotetaan korvaavaa pelaajaa.");
			const active = game.activeSeat(match);
			requireCondition(!memberOnline(room, active.personId) || now() - game.lastActionAt(match) > SKIP_AFTER_MS, "Vuoron voi ohittaa vasta, kun pelaaja on ollut minuutin toimettomana.");
			advance(room, game.skipTurn(match, roomRandom(room.id), now()));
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
			forget(room, target.id);
			room.countdownAt = null;
			room.notice = `${target.name} poistettiin pöydästä.`;
			return;
		}
		requireCondition(running(room), "Palaa aulaan ennen pelaajien poistamista.");
		const seat = game.seatsOf(match).find(s => s.id === action.seatId && !s.removed);
		requireCondition(seat, "Pelaajaa ei ole pelissä.");
		requireCondition(!memberOnline(room, seat.personId), "Voit poistaa vain pelaajan, jonka yhteys on poikki.");
		const result = game.removeSeat(match, seat.id, roomRandom(room.id), now());
		room.vote = null;
		if (result.kind === "waiting") {
			room.waitingSeatId = seat.id;
			room.notice = result.notice ?? "Jatkamiseen tarvitaan korvaava pelaaja. Voitte myös päättää pelin.";
			return;
		}
		room.waitingSeatId = null;
		advance(room, result);
		room.seated = room.seated.filter(id => id !== seat.personId);
		room.ready = room.ready.filter(id => id !== seat.personId);
	}
	app.get("/api/health", async function () { return { ok: true }; });
	app.get("/api/rooms/open", async function (): Promise<OpenRoomView[]> {
		// A table everyone has left without closing it stays for them to return to, but nobody is there to join.
		const attended = (room: Room): boolean => room.members.some(member => !member.computer && online(member.id));
		return [...rooms.values()].filter(room => room.open && attended(room)).sort((a, b) => b.lastActivityAt - a.lastActivityAt).map(function (room) {
			return { id: room.id, gameId: room.gameId, hostName: room.members.find(member => member.id === room.hostId)?.name ?? "Tuntematon", seatedCount: room.seated.length, spectatorCount: room.members.length - room.seated.length, playing: running(room) };
		});
	});
	app.get<{ Params: { id: string } }>("/api/rooms/:id", async function (request, reply) {
		const room = rooms.get(request.params.id);
		if (!room) { return reply.code(404).send({ error: "Pöytää ei löytynyt." }); }
		const info: RoomInfo = { id: room.id, gameId: room.gameId, appearance: gameOf(room).publicAppearance?.(lobbyOf(room)) };
		return info;
	});
	app.post("/api/rooms", {
		errorHandler: function (error, _request, reply) {
			if (error.code === "FST_ERR_CTP_EMPTY_JSON_BODY" || error.code === "FST_ERR_CTP_INVALID_JSON_BODY") {
				return reply.code(400).send({ error: "Valitse peli." });
			}
			throw error;
		}
	}, async function (request, reply) {
		const body = createRoomSchema.safeParse(request.body);
		if (!body.success) { return reply.code(400).send({ error: "Valitse peli." }); }
		const game = gamesById.get(body.data.gameId);
		if (!game) { return reply.code(400).send({ error: "Tuntematon peli." }); }
		const room: Room = { id: createRoomCode(), gameId: game.id, revision: 0, members: [], seated: [], ready: [], hostId: "", countdownAt: null, match: null, waitingSeatId: null, vote: null, promptAt: null, open: true, notice: game.notices.welcome, lastActivityAt: now(), lobbies: { [game.id]: game.newLobby() }, lobbyMembers: {} };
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
		const cookie = sameOrigin(socket.handshake) ? socket.handshake.headers.cookie : undefined;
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
				const accountId = accounts.session(cookie);
				const guestId = accounts.guest(cookie);
				let member = accountId ? room.members.find((m): m is HumanMember => !m.computer && m.accountId === accountId) : undefined;
				let reclaimed = Boolean(member);
				if (!member && data.token) {
					member = room.members.find((m): m is HumanMember => !m.computer && !m.accountId && m.token === data.token);
					if (member && accountId && (!member.guestId || member.guestId === guestId)) {
						member.accountId = accountId;
						member.token = randomUUID();
					}
				}
				if (!member) {
					const named = room.members.find(m => normalizeName(m.name) === normalizedName);
					if (named) {
						requireCondition(!named.computer && !named.accountId && !online(named.id), "Nimi on jo käytössä.");
						member = named; member.token = randomUUID(); reclaimed = true;
					}
					else {
						member = { id: randomUUID(), name: data.name, token: randomUUID(), accountId };
						gameOf(room).welcome(lobbyOf(room), member.id, memberIds(room), room.seated, profileLook(member));
						room.members.push(member);
						if (!running(room) && room.seated.length < gameOf(room).seats.max) { room.seated.push(member.id); room.countdownAt = null; }
					}
				}
				member.guestId = member.accountId ? undefined : guestId;
				if (!room.members.some(m => m.id === room.hostId && !m.computer)) { room.hostId = member.id; }
				const seat = seatOf(room, member.id);
				if (room.vote && (room.vote.voters.includes(member.id) || (seat && room.vote.seatId === seat.id))) { room.vote = null; }
				if (seat && running(room)) {
					if (room.waitingSeatId === seat.id) { room.waitingSeatId = null; }
					const game = gameOf(room);
					if (game.replacement && game.activeSeat(room.match).id === seat.id) { room.promptAt = now(); }
				}
				room.notice = reclaimed ? `${member.name} palasi pöytään.` : `${member.name} liittyi seuraan.`;
				touch(room); save(room);
				connections.get(member.id)?.emit("replaced");
				identity = { roomId: room.id, personId: member.id };
				connections.set(member.id, socket);
				if (member.accountId) { protectedSockets.set(socket, member.accountId); }
				acknowledge({ ok: true, token: member.token }); broadcast(room); scheduleComputerTurn(room);
			}
			catch (error) { replyError(error, acknowledge); }
		});
		socket.on("command", function (input: unknown, acknowledge: (reply: Reply) => void) {
			if (typeof acknowledge !== "function") { return; }
			try {
				const protectedAccount = protectedSockets.get(socket);
				requireCondition(!protectedAccount || accounts.session(cookie) === protectedAccount, "Kirjaudu uudelleen.");
				requireCondition(identity && connections.get(identity.personId) === socket, "Paikkasi on käytössä toisella laitteella.");
				if (now() - rateWindow > 1000) { rateWindow = now(); commands = 0; }
				requireCondition(++commands <= 30, "Liian monta toimintoa. Odota hetki.");
				const parsed = commandSchema.safeParse(input);
				requireCondition(parsed.success, "Virheellinen toiminto.");
				const command = parsed.data;
				const original = rooms.get(identity.roomId);
				requireCondition(original, "Pöytää ei löytynyt.");
				if (store.hasReceipt(original.id, identity.personId, command.id)) { acknowledge({ ok: true }); socket.emit("state", publicView(original, identity.personId)); return; }
				if (command.action.kind === "choice" && command.action.game !== undefined && command.action.game !== original.gameId) {
					socket.emit("state", publicView(original, identity.personId));
					throw new GameError("Isäntä vaihtoi juuri peliä. Tee valintasi uudelleen.");
				}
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
				scheduleComputerTurn(room, computerPrompt(room) !== computerPrompt(original));
				if (command.action.kind === "leave-table") { dismiss(identity.personId, socket); }
			}
			catch (error) { replyError(error, acknowledge); }
		});
		socket.on("disconnect", function () {
			protectedSockets.delete(socket);
			if (!identity || connections.get(identity.personId) !== socket) { return; }
			connections.delete(identity.personId);
			const original = rooms.get(identity.roomId);
			if (!original) { return; }
			const room = structuredClone(original);
			room.ready = room.ready.filter(id => id !== identity!.personId);
			if (room.seated.includes(identity.personId)) { room.countdownAt = null; }
			if (room.vote && (room.vote.voters.includes(identity.personId) || room.vote.requesterId === identity.personId)) { room.vote = null; }
			try {
				// A lobby waits for its people, who may be visiting their profiles or reloading the page.
				if (room.match === null || room.members.some(m => m.computer || online(m.id))) { touch(room); }
				save(room); broadcast(room);
			}
			catch (error) { console.error(`takahuone: could not record a disconnect in room ${room.id}`, error); }
		});
	});
	let pruneAfter = 0;
	const timer = setInterval(function () {
		if (now() >= pruneAfter) {
			pruneAfter = now() + 60_000;
			try { store.history.prune(now()); }
			catch (error) { console.error("takahuone: could not prune guest history", error); }
		}
		for (const [socket, owner] of protectedSockets) {
			if (accounts.session(socket.handshake.headers.cookie) !== owner) { socket.disconnect(); }
		}
		for (const original of [...rooms.values()]) {
			try {
				if (now() - original.lastActivityAt >= roomInactivityMs) { deleteRoom(original); continue; }
				if (original.match === null && original.countdownAt === null && gameOf(original).computers && everyoneReady(original)) {
					const room = structuredClone(original);
					maybeCountdown(room); save(room); broadcast(room);
				}
				else if (original.countdownAt !== null && original.countdownAt <= now()) {
					const room = structuredClone(original);
					room.countdownAt = null;
					if (room.match === null && everyoneReady(room)) { startMatch(room); }
					touch(room); save(room); broadcast(room); scheduleComputerTurn(room);
				}
			}
			catch (error) { console.error(`takahuone: could not update room ${original.id}`, error); }
		}
	}, 250);
	for (const room of rooms.values()) { scheduleComputerTurn(room); }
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
			for (const timer of computerTimers.values()) { clearTimeout(timer); }
			computerTimers.clear();
			await new Promise<void>(function (done) { io.close(function () { done(); }); });
			await app.close(); store.close();
		}
	};
}
