// The room host with two small fake games. Games' own tests cover the room rules with real matches.
import { afterEach, describe, expect, it, vi } from "vitest";
import { io, type Socket } from "socket.io-client";
import { mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { tokenDigest } from "./account-store";
import { z } from "zod";
import { requireCondition } from "../index";
import type { OpenRoomView, Reply, RoomAction, RoomView } from "../protocol";
import { createRuntime, type GameServer, type MatchSeat, type Runtime } from "./index";

interface CardMatch { id?: string; endedAt?: number; seats: MatchSeat[]; hands: Record<string, string>; active: number; ended: boolean }
interface CardLobby { stake: number; history: string[] }
/** A two-player card game whose hands are hidden: each person sees only their own. */
const cards: GameServer<CardMatch, CardLobby, { type: "pass" }, { kind: "set-stake"; stake: number }> = {
	id: "cards",
	seats: { min: 2, max: 2 },
	actionSchema: z.object({ type: z.literal("pass") }),
	choiceSchema: z.object({ kind: z.literal("set-stake"), stake: z.number().int() }),
	ownChoices: new Set(),
	notices: { welcome: "Kortit jakoon.", lobby: "Uusi jako." },
	newLobby: () => ({ stake: 1, history: [] }),
	restoreLobby: stored => stored,
	welcome: () => undefined,
	seat: () => undefined,
	leave: () => undefined,
	choose: function (lobby, choice, context) {
		requireCondition(context.host, "Vain isäntä voi valita panoksen.");
		lobby.stake = choice.stake;
		return { unready: true };
	},
	readyKey: lobby => String(lobby.stake),
	viewLobby: lobby => lobby,
	start: (id, people) => ({ match: { id, seats: people.map((person, index) => ({ id: `s${index}`, personId: person.id, name: person.name, removed: false })), hands: Object.fromEntries(people.map(person => [person.id, `salainen käsi ${person.name}`])), active: 0, ended: false } }),
	apply: function (match, seatId) {
		requireCondition(seatId === match.seats[match.active]!.id, "Ei ole sinun vuorosi.");
		const next = match.seats.findIndex((seat, index) => index > match.active && !seat.removed);
		return { match: { ...match, active: next < 0 ? match.seats.findIndex(seat => !seat.removed) : next } };
	},
	viewMatch: (match, personId) => ({ seats: match.seats, active: match.active, hand: match.hands[personId] ?? null }),
	seatsOf: match => match.seats,
	activeSeat: match => match.seats[match.active]!,
	isEnded: match => match.ended,
	lastActionAt: () => 0,
	removeSeat: function (match, seatId) {
		const seats = match.seats.map(seat => seat.id === seatId ? { ...seat, removed: true } : seat);
		const active = seats[match.active]!.removed ? seats.findIndex(seat => !seat.removed) : match.active;
		const ended = seats.filter(seat => !seat.removed).length < 2;
		return { kind: ended ? "ended" : "removed", match: { ...match, seats, active, ended } };
	},
	end: (match, now) => ({ match: { ...match, ended: true, endedAt: now } })
};
/** The same table with another name, its own only move and more chairs. */
const coins: GameServer = { ...cards, id: "coins", seats: { min: 2, max: 4 }, actionSchema: z.object({ type: z.literal("flip") }) } as GameServer;

interface Client { socket: Socket; state: RoomView | null; received: string[] }
const runtimes: Runtime[] = [];
const clients: Client[] = [];
const paths: string[] = [];
async function waitFor(predicate: () => boolean): Promise<void> {
	const deadline = Date.now() + 4000;
	while (!predicate()) {
		if (Date.now() > deadline) { throw new Error("Timed out waiting for server state"); }
		await new Promise(function (done) { setTimeout(done, 10); });
	}
}
async function start(games: readonly [GameServer, ...GameServer[]], path = ":memory:", countdownMs = 20, now?: () => number): Promise<{ runtime: Runtime; url: string }> {
	const runtime = await createRuntime(path, games, { countdownMs, now }); runtimes.push(runtime);
	return { runtime, url: await runtime.app.listen({ port: 0, host: "127.0.0.1" }) };
}
async function createRoom(runtime: Runtime, gameId: string): Promise<string> {
	const response = await runtime.app.inject({ method: "POST", url: "/api/rooms", payload: { gameId } });
	expect(response.statusCode).toBe(200);
	return response.json<{ id: string }>().id;
}
async function connect(url: string, roomId: string, name: string, cookie?: string): Promise<Client> {
	const socket = io(url, { transports: ["websocket"], reconnection: false, extraHeaders: cookie ? { cookie } : undefined });
	const client: Client = { socket, state: null, received: [] }; clients.push(client);
	socket.onAny(function (...message: unknown[]) { client.received.push(JSON.stringify(message)); });
	socket.on("state", function (state: RoomView) { client.state = state; });
	expect(await socket.emitWithAck("join", { roomId, name }) as Reply).toMatchObject({ ok: true });
	await waitFor(() => client.state !== null);
	return client;
}
async function act(client: Client, action: RoomAction): Promise<Reply> {
	const revision = client.state!.revision;
	const reply = await client.socket.emitWithAck("command", { id: randomUUID(), revision, action }) as Reply;
	if (reply.ok) { await waitFor(() => client.state!.revision > revision); }
	return reply;
}
async function startGame(group: Client[]): Promise<void> {
	for (const client of group) { expect(await act(client, { kind: "ready", ready: true, key: client.state!.readyKey })).toEqual({ ok: true }); }
	await waitFor(() => group.every(client => client.state!.match !== null));
}
afterEach(async function () {
	for (const client of clients.splice(0)) { client.socket.disconnect(); }
	for (const runtime of runtimes.splice(0)) { await runtime.close(); }
	for (const path of paths.splice(0)) { rmSync(path, { recursive: true, force: true }); }
});

describe("games in rooms", function () {
	it("lists open tables from different games with their hosts", async function () {
		const { runtime, url } = await start([cards, coins]);
		const cardRoom = await createRoom(runtime, cards.id);
		const coinRoom = await createRoom(runtime, coins.id);
		const cardHost = await connect(url, cardRoom, "Aino");
		const coinHost = await connect(url, coinRoom, "Pekka");
		expect(cardHost.state!.gameId).toBe(cards.id);
		expect(coinHost.state!.gameId).toBe(coins.id);

		const response = await runtime.app.inject({ method: "GET", url: "/api/rooms/open" });
		expect(response.statusCode).toBe(200);
		expect(response.json<OpenRoomView[]>().sort((a, b) => a.gameId.localeCompare(b.gameId))).toEqual([
			{ id: cardRoom, gameId: cards.id, hostName: "Aino", seatedCount: 1, spectatorCount: 0, playing: false },
			{ id: coinRoom, gameId: coins.id, hostName: "Pekka", seatedCount: 1, spectatorCount: 0, playing: false }
		]);
	});
	it("lists a table only while a person is there, and again when one returns", async function () {
		const { runtime, url } = await start([robots]);
		async function listed(): Promise<string[]> {
			return (await runtime.app.inject({ method: "GET", url: "/api/rooms/open" })).json<OpenRoomView[]>().map(room => room.id);
		}
		const roomId = await createRoom(runtime, robots.id);
		const host = await connect(url, roomId, "Aino");
		expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true });
		expect(await listed()).toEqual([roomId]);
		host.socket.disconnect();
		await expect.poll(listed).toEqual([]);
		// The link still opens the table, and a person at it brings it back to the list.
		expect((await runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` })).statusCode).toBe(200);
		await connect(url, roomId, "Pekka");
		expect(await listed()).toEqual([roomId]);
	});
	it("gives invite visitors only the game's public appearance even during a match", async function () {
		const dressedCards: typeof cards = { ...cards, publicAppearance: lobby => ({ tablecloth: lobby.stake > 1 ? "green" : "blue" }) };
		const { runtime, url } = await start([dressedCards, coins]);
		const cardRoom = await createRoom(runtime, cards.id);
		const coinRoom = await createRoom(runtime, coins.id);
		const host = await connect(url, cardRoom, "Aino");
		const guest = await connect(url, cardRoom, "Pekka");
		await waitFor(() => host.state!.members.length === 2);
		expect(await act(host, { kind: "choice", choice: { kind: "set-stake", stake: 5 } })).toEqual({ ok: true });
		await waitFor(() => guest.state!.readyKey === "cards:5");
		await startGame([host, guest]);

		const response = await runtime.app.inject({ method: "GET", url: `/api/rooms/${cardRoom}` });
		expect(response.statusCode).toBe(200);
		expect(response.json()).toEqual({ id: cardRoom, gameId: cards.id, appearance: { tablecloth: "green" } });
		const withoutAppearance = await runtime.app.inject({ method: "GET", url: `/api/rooms/${coinRoom}` });
		expect(withoutAppearance.statusCode).toBe(200);
		expect(withoutAppearance.json()).toEqual({ id: coinRoom, gameId: coins.id });
	});
	it.each([
		{ reason: "no body", request: {} },
		{ reason: "a missing identifier", request: { payload: {} } },
		{ reason: "a non-string identifier", request: { payload: { gameId: 42 } } },
		{ reason: "a blank identifier", request: { payload: { gameId: " " } } },
		{ reason: "empty JSON", request: { headers: { "content-type": "application/json" }, payload: "" } },
		{ reason: "invalid JSON", request: { headers: { "content-type": "application/json" }, payload: "{" } }
	])("asks the caller to choose a game for $reason without creating a room", async function ({ request }) {
		const { runtime } = await start([cards]);
		const response = await runtime.app.inject({ method: "POST", url: "/api/rooms", ...request });
		expect(response.statusCode).toBe(400);
		expect(response.json()).toEqual({ error: "Valitse peli." });
		expect(runtime.store.all()).toEqual([]);
	});
	it("refuses a game it does not host and creates no room", async function () {
		const { runtime } = await start([cards]);
		const response = await runtime.app.inject({ method: "POST", url: "/api/rooms", payload: { gameId: "shakki" } });
		expect(response.statusCode).toBe(400);
		expect(response.json()).toEqual({ error: "Tuntematon peli." });
		expect(runtime.store.all()).toEqual([]);
	});
	it("rejects another game's move and lobby choice without changing the room", async function () {
		const { runtime, url } = await start([cards, coins]);
		const roomId = await createRoom(runtime, cards.id);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		expect(await act(a, { kind: "choice", choice: { kind: "set-mode", mode: "speed" } })).toEqual({ ok: false, error: "Virheellinen toiminto." });
		await startGame([a, b]);
		const before = runtime.store.all();
		expect(await act(a, { kind: "game", action: { type: "flip" } })).toEqual({ ok: false, error: "Virheellinen toiminto." });
		expect(runtime.store.all()).toEqual(before);
		expect(await act(a, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
	});
	it("never sends one person's hidden hand to anyone else", async function () {
		const { runtime, url } = await start([cards]);
		const roomId = await createRoom(runtime, cards.id);
		const a = await connect(url, roomId, "Aino");
		const b = await connect(url, roomId, "Pekka");
		const watcher = await connect(url, roomId, "Katsoja");
		await waitFor(() => a.state!.members.length === 3);
		expect(a.state!.members.map(member => member.seated)).toEqual([true, true, false]);
		await startGame([a, b]);
		expect(await act(a, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
		await waitFor(() => clients.every(client => (client.state!.match as { active: number }).active === 1));
		expect(a.state!.match).toMatchObject({ hand: "salainen käsi Aino" });
		expect(b.state!.match).toMatchObject({ hand: "salainen käsi Pekka" });
		expect(a.received.join()).not.toContain("salainen käsi Pekka");
		expect(b.received.join()).not.toContain("salainen käsi Aino");
		expect(watcher.received.join()).not.toContain("salainen käsi");
	});
	it("refuses a ready made for a choice the host has since changed", async function () {
		const { runtime, url } = await start([cards]);
		const roomId = await createRoom(runtime, cards.id);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		const seen = b.state!.readyKey;
		expect(await act(a, { kind: "choice", choice: { kind: "set-stake", stake: 5 } })).toEqual({ ok: true });
		await waitFor(() => b.state!.readyKey === "cards:5");
		expect(await act(b, { kind: "ready", ready: true, key: seen })).toEqual({ ok: false, error: "Isäntä vaihtoi juuri pelimuodon. Katso uusi muoto ja ilmoittaudu uudelleen." });
		expect((await act(b, { kind: "ready", ready: true, key: "cards:5" })).ok).toBe(true);
	});
	it.each([
		["the game's own pace", 700, undefined, 700],
		["4300 ms when the game sets none", undefined, undefined, 4300],
		["the deployment's pace over the game's", 700, 90, 90]
	])("lets computers act at %s", async function (_name, delayMs, computerDelayMs, expected) {
		const quick = { ...cards, computers: { names: ["Robo"], fallbackName: String, delayMs, action: () => ({ type: "pass" }) } } as GameServer;
		const timeouts = vi.spyOn(globalThis, "setTimeout");
		const runtime = await createRuntime(":memory:", [quick], { countdownMs: 20, computerDelayMs }); runtimes.push(runtime);
		const host = await connect(await runtime.app.listen({ port: 0, host: "127.0.0.1" }), await createRoom(runtime, quick.id), "Aino");
		expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true });
		await startGame([host]);
		timeouts.mockClear();
		expect(await act(host, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
		expect(timeouts.mock.calls.map(call => call[1])).toContain(expected);
		timeouts.mockRestore();
	});
	it("makes a computer's turn wait until the game allows it, also when the wait has grown", async function () {
		let notBefore = 0;
		const moves: number[] = [];
		const waiting = {
			...cards,
			apply: function (match, seatId, action, random, now) { moves.push(Date.now()); return cards.apply(match, seatId, action, random, now); },
			computers: { names: ["Robo"], fallbackName: String, delayMs: 20, notBefore: () => notBefore, action: () => ({ type: "pass" }) }
		} satisfies typeof cards as GameServer;
		const { runtime, url } = await start([waiting]);
		const host = await connect(url, await createRoom(runtime, cards.id), "Aino");
		expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true });
		await startGame([host]);
		const soon = notBefore = Date.now() + 100;
		expect(await act(host, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
		notBefore = soon + 200;
		await waitFor(() => moves.length === 2);
		expect(moves[1]!).toBeGreaterThanOrEqual(soon + 200);
	});
	it("lets a computer predict before the moment its turn must wait for", async function () {
		let predictions = 0;
		const waiting = {
			...cards,
			apply: match => ({ match }),
			computers: { names: ["Robo"], fallbackName: String, delayMs: 20, notBefore: () => Number.MAX_SAFE_INTEGER, action: () => ({ type: "pass" }), prediction: () => predictions++ < 3 ? { type: "pass" } : null }
		} satisfies typeof cards as GameServer;
		const { runtime, url } = await start([waiting]);
		const host = await connect(url, await createRoom(runtime, cards.id), "Aino");
		expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true });
		const applied = vi.spyOn(waiting, "apply");
		await startGame([host]);
		await waitFor(() => applied.mock.calls.length > 0);
	});
	it("refuses to add a computer to a game without computer players", async function () {
		const { runtime, url } = await start([cards]);
		const host = await connect(url, await createRoom(runtime, cards.id), "A");
		expect(await act(host, { kind: "add-computer" })).toEqual({ ok: false, error: "Tähän peliin ei voi lisätä tietokonepelaajia." });
		expect(host.state!.members.map(member => member.name)).toEqual(["A"]);
	});
	it("refuses to skip a turn in a game that has no skipping", async function () {
		const { runtime, url } = await start([cards]);
		const roomId = await createRoom(runtime, cards.id);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		await startGame([a, b]);
		expect(await act(a, { kind: "skip-turn" })).toEqual({ ok: false, error: "Tässä pelissä vuoroa ei voi ohittaa." });
	});
	it("removes an offline seat and keeps playing when the game can continue", async function () {
		const { runtime, url } = await start([{ ...cards, seats: { min: 2, max: 3 } }]);
		const roomId = await createRoom(runtime, cards.id);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		const c = await connect(url, roomId, "C");
		await waitFor(() => a.state!.members.length === 3);
		await startGame([a, b, c]);

		b.socket.disconnect();
		await waitFor(() => a.state!.members.some(member => member.id === b.state!.me && !member.online));
		expect(await act(a, { kind: "remove", seatId: "s1" })).toEqual({ ok: true });
		expect(a.state).toMatchObject({ running: true, waitingSeatId: null });
		expect(a.state!.members.find(member => member.id === b.state!.me)).toMatchObject({ seated: false });
		expect(a.state!.match).toHaveProperty("seats.1", expect.objectContaining({ id: "s1", removed: true }));
		expect(await act(a, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
		expect(a.state!.match).toMatchObject({ active: 2 });
	});
	it("ends the match when the game ends on seat removal", async function () {
		const { runtime, url } = await start([cards]);
		const roomId = await createRoom(runtime, cards.id);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		await startGame([a, b]);

		b.socket.disconnect();
		await waitFor(() => a.state!.members.some(member => member.id === b.state!.me && !member.online));
		expect(await act(a, { kind: "remove", seatId: "s1" })).toEqual({ ok: true });
		expect(a.state).toMatchObject({ running: false, waitingSeatId: null });
		expect(a.state!.members.find(member => member.id === b.state!.me)).toMatchObject({ seated: false });
		expect(await act(a, { kind: "lobby" })).toEqual({ ok: true });
		expect(a.state!.match).toBeNull();
	});
	it("blocks play while waiting and restores the same seat and hand on return", async function () {
		const { runtime, url } = await start([{ ...cards, removeSeat: () => ({ kind: "waiting" }) }]);
		const roomId = await createRoom(runtime, cards.id);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		await startGame([a, b]);
		const before = a.state!.match;

		b.socket.disconnect();
		await waitFor(() => a.state!.members.some(member => member.id === b.state!.me && !member.online));
		expect(await act(a, { kind: "remove", seatId: "s1" })).toEqual({ ok: true });
		expect(a.state).toMatchObject({ running: true, waitingSeatId: "s1", match: before });
		expect(a.state!.members.find(member => member.id === b.state!.me)).toMatchObject({ seated: true });
		expect((await act(a, { kind: "game", action: { type: "pass" } })).ok).toBe(false);
		expect(a.state!.match).toEqual(before);

		const back = await connect(url, roomId, "B");
		expect(back.state).toMatchObject({ me: b.state!.me, waitingSeatId: null, match: { hand: "salainen käsi B" } });
		await waitFor(() => a.state!.revision === back.state!.revision);
		expect(a.state!.match).toEqual(before);
		expect(await act(a, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
		expect(a.state!.match).toMatchObject({ active: 1 });
	});
	it("keeps one recap per match through a rematch, restart and the last disconnect", async function () {
		const keepingCards: typeof cards = {
			...cards,
			history: {
				record: function (lobby, match) { lobby.history.push(match.seats[match.active]!.name); },
				hasEntries: lobby => lobby.history.length > 0
			}
		};
		const directory = mkdtempSync(join(tmpdir(), "kit-history-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start([keepingCards], path);
		const roomId = await createRoom(first.runtime, cards.id);
		const a = await connect(first.url, roomId, "A");
		const b = await connect(first.url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		await startGame([a, b]);

		expect(await act(a, { kind: "end" })).toEqual({ ok: true });
		expect(a.state!.lobby).toMatchObject({ history: ["A"] });
		expect(await act(a, { kind: "rematch" })).toEqual({ ok: true });
		expect(a.state).toMatchObject({ running: true, lobby: { history: ["A"] } });
		expect(await act(a, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
		expect(await act(a, { kind: "lobby" })).toMatchObject({ ok: false });
		await waitFor(() => b.state!.revision === a.state!.revision);
		expect(await act(b, { kind: "lobby", endRunning: true })).toMatchObject({ ok: false, error: "Vain isäntä voi palata aulaan." });
		expect(await act(a, { kind: "lobby", endRunning: true })).toEqual({ ok: true });
		expect(a.state).toMatchObject({ match: null, lobby: { history: ["A", "B"] } });

		a.socket.disconnect();
		b.socket.disconnect();
		await first.runtime.close();
		runtimes.splice(runtimes.indexOf(first.runtime), 1);
		const second = await start([keepingCards], path);
		const returning = await connect(second.url, roomId, "A");
		expect(returning.state).toMatchObject({ match: null, lobby: { history: ["A", "B"] } });

		const serverSocket = second.runtime.io.sockets.sockets.get(returning.socket.id!)!;
		const disconnected = once(serverSocket, "disconnect");
		returning.socket.disconnect();
		await disconnected;
		expect((await second.runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` })).statusCode).toBe(200);
		expect((await connect(second.url, roomId, "A")).state!.lobby).toMatchObject({ history: ["A", "B"] });
	});
	it("discards the rooms of a game it no longer hosts and restores the rest", async function () {
		const directory = mkdtempSync(join(tmpdir(), "kit-games-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start([cards, coins], path);
		const kept = await createRoom(first.runtime, cards.id);
		const lost = await createRoom(first.runtime, coins.id);
		for (const roomId of [kept, lost]) {
			const a = await connect(first.url, roomId, "A");
			const b = await connect(first.url, roomId, "B");
			await waitFor(() => a.state!.members.length === 2);
			// A room in play outlives its sockets.
			await startGame([a, b]);
		}
		for (const client of clients.splice(0)) { client.socket.disconnect(); }
		await runtimes.splice(0)[0]!.close();
		const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
		try {
			const second = await start([cards], path);
			expect((await second.runtime.app.inject({ method: "GET", url: `/api/rooms/${kept}` })).statusCode).toBe(200);
			expect((await second.runtime.app.inject({ method: "GET", url: `/api/rooms/${lost}` })).statusCode).toBe(404);
			expect(warn).toHaveBeenCalledWith(expect.stringContaining(lost));
			expect((await connect(second.url, kept, "A")).state!.match).toMatchObject({ hand: "salainen käsi A" });
		}
		finally { warn.mockRestore(); }
	});
});

interface PortraitLobby { mode: string; looks: Record<string, number>; drinks: Record<string, string> }
/** A game for up to six whose players each wear a portrait that no other seated player has, and pick a drink of their own. */
const portraits: GameServer<CardMatch, PortraitLobby, { type: "pass" }, { kind: "set-mode"; mode: string } | { kind: "set-drink"; drink: string }> = {
	...(cards as unknown as GameServer<CardMatch, PortraitLobby, { type: "pass" }, { kind: "set-mode"; mode: string } | { kind: "set-drink"; drink: string }>),
	id: "portraits",
	seats: { min: 2, max: 6 },
	choiceSchema: z.discriminatedUnion("kind", [z.object({ kind: z.literal("set-mode"), mode: z.string() }), z.object({ kind: z.literal("set-drink"), drink: z.string() })]),
	ownChoices: new Set(["set-drink"]),
	newLobby: () => ({ mode: "classic", looks: {}, drinks: {} }),
	restoreLobby: stored => ({ ...stored, drinks: stored.drinks ?? {} }),
	welcome: function (lobby, personId, _members, seated) {
		const taken = seated.map(id => lobby.looks[id]);
		let look = 0;
		while (taken.includes(look)) { look++; }
		lobby.looks[personId] = look;
	},
	seat: function (lobby, personId, _members, seated) {
		const taken = seated.filter(id => id !== personId).map(id => lobby.looks[id]);
		let look = lobby.looks[personId] ?? 0;
		while (taken.includes(look)) { look++; }
		lobby.looks[personId] = look;
	},
	leave: function (lobby, personId) { delete lobby.looks[personId]; delete lobby.drinks[personId]; },
	choose: function (lobby, choice, context) {
		if (choice.kind === "set-drink") { lobby.drinks[context.personId] = choice.drink; return {}; }
		requireCondition(context.host, "Vain isäntä voi valita muodon.");
		lobby.mode = choice.mode;
		return { unready: true };
	},
	readyKey: lobby => lobby.mode
};
/** A game for up to four with computer players and a record of each match. */
const robots: GameServer<CardMatch, CardLobby> = {
	...(cards as unknown as GameServer<CardMatch, CardLobby>),
	id: "robots",
	seats: { min: 2, max: 4 },
	computers: { names: ["🤖 Yksi", "🤖 Kaksi", "🤖 Kolme"], fallbackName: index => `🤖 ${index}`, action: () => ({ type: "pass" }) },
	history: {
		record: function (lobby, match) { lobby.history.push(match.seats.map(seat => seat.name).join()); },
		hasEntries: lobby => lobby.history.length > 0
	}
};
async function stale(client: Client, revision: number, action: RoomAction): Promise<Reply> {
	return await client.socket.emitWithAck("command", { id: randomUUID(), revision, action }) as Reply;
}
async function table(url: string, roomId: string, names: readonly string[]): Promise<Client[]> {
	const group: Client[] = [];
	for (const name of names) { group.push(await connect(url, roomId, name)); }
	await waitFor(() => group.every(client => client.state!.members.length === names.length));
	return group;
}
async function changeGame(host: Client, group: readonly Client[], gameId: string): Promise<void> {
	expect(await act(host, { kind: "set-game", gameId })).toEqual({ ok: true });
	await waitFor(() => group.every(client => client.state!.gameId === gameId && client.state!.revision === host.state!.revision));
}

describe("changing the game", function () {
	it("moves everyone to the new game with the same link, members, host and visibility", async function () {
		const { runtime, url } = await start([portraits, robots]);
		const roomId = await createRoom(runtime, portraits.id);
		const [host, guest] = await table(url, roomId, ["Aino", "Pekka"]);
		expect(await act(host!, { kind: "set-open", open: false })).toEqual({ ok: true });
		await changeGame(host!, [host!, guest!], robots.id);

		expect(guest!.state).toMatchObject({ id: roomId, gameId: robots.id, hostId: host!.state!.me, open: false, seats: { min: 2, max: 4 }, readyKey: "robots:1" });
		expect(guest!.state!.members.map(member => [member.name, member.seated])).toEqual([["Aino", true], ["Pekka", true]]);
		expect(guest!.state!.notice).toBe("Isäntä vaihtoi peliä. Ilmoittaudu uudelleen valmiiksi.");
		expect((await runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` })).json()).toEqual({ id: roomId, gameId: robots.id });
		expect(await act(host!, { kind: "set-open", open: true })).toEqual({ ok: true });
		expect((await runtime.app.inject({ method: "GET", url: "/api/rooms/open" })).json()).toEqual([expect.objectContaining({ id: roomId, gameId: robots.id })]);
	});
	it("tells the host which games exist and which of them have computer players", async function () {
		const { runtime, url } = await start([portraits, robots]);
		const host = await connect(url, await createRoom(runtime, portraits.id), "Aino");
		expect(host.state!.games).toEqual([
			{ id: "portraits", seats: { min: 2, max: 6 }, computers: false },
			{ id: "robots", seats: { min: 2, max: 4 }, computers: true }
		]);
	});
	it("refuses a change from anyone but the host, during or after a match, to an unknown game or to the same game", async function () {
		const { runtime, url } = await start([portraits, robots]);
		const roomId = await createRoom(runtime, portraits.id);
		const [host, guest] = await table(url, roomId, ["Aino", "Pekka"]);
		expect(await act(guest!, { kind: "set-game", gameId: robots.id })).toEqual({ ok: false, error: "Vain isäntä voi vaihtaa peliä." });
		expect(await act(host!, { kind: "set-game", gameId: "shakki" })).toEqual({ ok: false, error: "Tätä peliä ei ole tarjolla." });
		expect(await act(host!, { kind: "set-game", gameId: portraits.id })).toEqual({ ok: false, error: "Tämä peli on jo valittu." });

		await startGame([host!, guest!]);
		expect(await act(host!, { kind: "set-game", gameId: robots.id })).toEqual({ ok: false, error: "Peliä voi vaihtaa vain aulassa. Palaa ensin aulaan." });
		expect(host!.state).toMatchObject({ gameId: portraits.id, running: true });
		expect(await act(host!, { kind: "end" })).toEqual({ ok: true });
		const ended = host!.state!.match;
		expect(await act(host!, { kind: "set-game", gameId: robots.id })).toEqual({ ok: false, error: "Peliä voi vaihtaa vain aulassa. Palaa ensin aulaan." });
		expect(host!.state).toMatchObject({ gameId: portraits.id, running: false, match: ended });
	});
	it("stops the countdown and clears every ready mark", async function () {
		const { runtime, url } = await start([portraits, robots], ":memory:", 60000);
		const roomId = await createRoom(runtime, portraits.id);
		const [host, guest] = await table(url, roomId, ["Aino", "Pekka"]);
		for (const client of [host!, guest!]) { expect(await act(client, { kind: "ready", ready: true, key: client.state!.readyKey })).toEqual({ ok: true }); }
		await waitFor(() => host!.state!.countdownAt !== null);
		await changeGame(host!, [host!, guest!], robots.id);
		expect(host!.state!.countdownAt).toBeNull();
		expect(host!.state!.members.every(member => !member.ready)).toBe(true);
	});
	it("sends computer players home when the new game has none, and the people keep their seats", async function () {
		const { runtime, url } = await start([robots, portraits]);
		const roomId = await createRoom(runtime, robots.id);
		const [host, guest] = await table(url, roomId, ["Aino", "Pekka"]);
		expect(await act(host!, { kind: "stand" })).toEqual({ ok: true });
		expect(await act(host!, { kind: "add-computer" })).toEqual({ ok: true });
		expect(await act(host!, { kind: "add-computer" })).toEqual({ ok: true });
		expect(await act(host!, { kind: "sit" })).toEqual({ ok: true });
		const computers = host!.state!.members.filter(member => member.computer).map(member => member.name);
		expect(computers).toHaveLength(2);
		await changeGame(host!, [host!, guest!], portraits.id);

		expect(guest!.state!.members.map(member => [member.name, member.seated])).toEqual([["Aino", true], ["Pekka", true]]);
		expect(guest!.state!.notice).toBe(`Isäntä vaihtoi peliä. Ilmoittaudu uudelleen valmiiksi. Tietokonepelaajat ${computers[0]} ja ${computers[1]} lähtivät, koska tässä pelissä ei ole tietokonepelaajia.`);
		expect(guest!.state!.lobby).toEqual({ mode: "classic", looks: { [host!.state!.me]: 0, [guest!.state!.me]: 1 }, drinks: {} });
	});
	it("moves those who sat down last to the spectators when the new game seats fewer", async function () {
		const { runtime, url } = await start([portraits, robots]);
		const roomId = await createRoom(runtime, portraits.id);
		const group = await table(url, roomId, ["A", "B", "C", "D", "E", "F"]);
		expect(group[0]!.state!.members.every(member => member.seated)).toBe(true);
		await changeGame(group[0]!, group, robots.id);

		expect(group[5]!.state!.members.map(member => [member.name, member.seated])).toEqual([["A", true], ["B", true], ["C", true], ["D", true], ["E", false], ["F", false]]);
		expect(group[5]!.state!.notice).toBe("Isäntä vaihtoi peliä. Ilmoittaudu uudelleen valmiiksi. E ja F siirtyivät katsomoon, koska pöytään mahtuu neljä.");
	});
	it("brings back each game's choices and looks, gives newcomers a look and forgets those who left, across a restart", async function () {
		const directory = mkdtempSync(join(tmpdir(), "kit-switch-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start([portraits, robots], path);
		const roomId = await createRoom(first.runtime, portraits.id);
		const [host, guest, leaver] = await table(first.url, roomId, ["Aino", "Pekka", "Ville"]);
		expect(await act(host!, { kind: "choice", choice: { kind: "set-mode", mode: "speed" } })).toEqual({ ok: true });
		await waitFor(() => guest!.state!.revision === host!.state!.revision);
		expect(await act(guest!, { kind: "choice", choice: { kind: "set-drink", drink: "olut" } })).toEqual({ ok: true });
		await waitFor(() => host!.state!.revision === guest!.state!.revision);
		const before = host!.state!.lobby as PortraitLobby;
		expect(before.looks).toEqual({ [host!.state!.me]: 0, [guest!.state!.me]: 1, [leaver!.state!.me]: 2 });

		await changeGame(host!, [host!, guest!, leaver!], robots.id);
		// A recap keeps the room through the restart, when nobody is connected.
		await startGame([host!, guest!, leaver!]);
		expect(await act(host!, { kind: "lobby", endRunning: true })).toEqual({ ok: true });
		await waitFor(() => leaver!.state!.revision === host!.state!.revision);
		expect(await stale(leaver!, leaver!.state!.revision, { kind: "leave-table" })).toEqual({ ok: true });
		const newcomer = await connect(first.url, roomId, "Kaisa");
		for (const client of clients.splice(0)) { client.socket.disconnect(); }
		await first.runtime.close();
		runtimes.splice(runtimes.indexOf(first.runtime), 1);

		const second = await start([portraits, robots], path);
		const [returning, back, again] = [await connect(second.url, roomId, "Aino"), await connect(second.url, roomId, "Pekka"), await connect(second.url, roomId, "Kaisa")];
		expect(again!.state!.me).toBe(newcomer.state!.me);
		await waitFor(() => returning.state!.members.every(member => member.online));
		await changeGame(returning, [returning, back, again], portraits.id);
		expect(returning.state!.lobby).toEqual({ mode: "speed", looks: { [returning.state!.me]: 0, [back.state!.me]: 1, [again.state!.me]: 2 }, drinks: { [back.state!.me]: "olut" } });
		expect(returning.state!.readyKey).toBe("portraits:speed");
	});
	it("refuses a ready mark and an own choice made for the game the room just left", async function () {
		const { runtime, url } = await start([portraits, robots]);
		const roomId = await createRoom(runtime, portraits.id);
		const [host, guest] = await table(url, roomId, ["Aino", "Pekka"]);
		const seen = { revision: guest!.state!.revision, key: guest!.state!.readyKey };
		expect(seen.key).toBe("portraits:classic");
		await changeGame(host!, [host!, guest!], robots.id);

		expect(await stale(guest!, seen.revision, { kind: "ready", ready: true, key: seen.key })).toEqual({ ok: false, error: "Isäntä vaihtoi juuri peliä. Katso uusi peli ja ilmoittaudu uudelleen." });
		expect(await stale(guest!, seen.revision, { kind: "choice", choice: { kind: "set-drink", drink: "olut" }, game: portraits.id })).toEqual({ ok: false, error: "Isäntä vaihtoi juuri peliä. Tee valintasi uudelleen." });
		await changeGame(host!, [host!, guest!], portraits.id);
		expect(guest!.state!.members.every(member => !member.ready)).toBe(true);
		expect(guest!.state!.lobby).toMatchObject({ drinks: {} });
		expect(await stale(guest!, seen.revision, { kind: "choice", choice: { kind: "set-drink", drink: "olut" }, game: portraits.id })).toEqual({ ok: true });
	});
	it("carries out the host's answer to a question that stayed open while the others went on", async function () {
		const { runtime, url } = await start([robots]);
		const roomId = await createRoom(runtime, robots.id);
		const [host, guest] = await table(url, roomId, ["Aino", "Pekka"]);
		await startGame([host!, guest!]);
		const asked = host!.state!.revision;
		const gone = await connect(url, roomId, "Kaisa");
		await waitFor(() => host!.state!.revision > asked);
		expect(await stale(guest!, asked, { kind: "lobby", endRunning: true })).toEqual({ ok: false, error: "Vain isäntä voi palata aulaan." });
		expect(await stale(host!, asked, { kind: "end" })).toEqual({ ok: true });
		await waitFor(() => !host!.state!.running);
		expect(await stale(host!, asked, { kind: "lobby", endRunning: true })).toEqual({ ok: true });
		await waitFor(() => host!.state!.match === null);
		expect(await stale(host!, asked, { kind: "remove", seatId: gone.state!.me })).toEqual({ ok: true });
		await waitFor(() => host!.state!.members.length === 2);
		// A move of the game still needs the table as it is now.
		await startGame([host!, guest!]);
		expect(await stale(host!, asked, { kind: "game", action: { type: "pass" } })).toEqual({ ok: false, error: "Tilanne muuttui. Tarkista valinta ja yritä uudelleen." });
	});
	it("keeps a room whose earlier game holds a recap when everyone disconnects from the lobby", async function () {
		const { runtime, url } = await start([robots, portraits]);
		const roomId = await createRoom(runtime, robots.id);
		const [host, guest] = await table(url, roomId, ["Aino", "Pekka"]);
		await startGame([host!, guest!]);
		expect(await act(host!, { kind: "lobby", endRunning: true })).toEqual({ ok: true });
		await waitFor(() => guest!.state!.revision === host!.state!.revision);
		await changeGame(host!, [host!, guest!], portraits.id);

		for (const client of [host!, guest!]) {
			const serverSocket = runtime.io.sockets.sockets.get(client.socket.id!)!;
			const disconnected = once(serverSocket, "disconnect");
			client.socket.disconnect();
			await disconnected;
		}
		expect((await runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` })).statusCode).toBe(200);
		const returning = await connect(url, roomId, "Aino");
		expect(returning.state!.gameId).toBe(portraits.id);
		await changeGame(returning, [returning], robots.id);
		expect((returning.state!.lobby as CardLobby).history).toHaveLength(1);
	});
	it("keeps an empty lobby and its seats for those who return, until 30 minutes have passed", async function () {
		let time = Date.now();
		const { runtime, url } = await start([robots, portraits], undefined, undefined, () => time);
		const roomId = await createRoom(runtime, robots.id);
		const [host] = await table(url, roomId, ["Aino"]);
		await changeGame(host!, [host!], portraits.id);
		const serverSocket = runtime.io.sockets.sockets.get(host!.socket.id!)!;
		const disconnected = once(serverSocket, "disconnect");
		host!.socket.disconnect();
		await disconnected;
		const returning = await connect(url, roomId, "Aino");
		expect(returning.state).toMatchObject({ gameId: portraits.id, hostId: returning.state!.me });
		expect(returning.state!.members).toMatchObject([{ name: "Aino", seated: true, online: true, ready: false }]);

		const again = once(runtime.io.sockets.sockets.get(returning.socket.id!)!, "disconnect");
		returning.socket.disconnect();
		await again;
		time += 31 * 60 * 1000;
		await expect.poll(async () => (await runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` })).statusCode).toBe(404);
	});
});

function accountSession(runtime: Runtime, nonce: string): { accountId: string; cookie: string } {
	const timestamp = Date.now();
	runtime.store.accounts.challenge(nonce, "guest", timestamp);
	const token = runtime.store.accounts.signIn("google-player", nonce, "guest", undefined, timestamp, timestamp + 86_400_000)!;
	return { accountId: runtime.store.accounts.session(token, timestamp)!, cookie: `takahuone-session=${token}` };
}

describe("account-backed room identity", function () {
	it("requires the account to recover its room seat and host role after restart", async function () {
		const directory = mkdtempSync(join(tmpdir(), "kit-account-room-"));
		paths.push(directory);
		const path = join(directory, "rooms.sqlite");
		const initial = await start([cards], path);
		const first = accountSession(initial.runtime, "initial");
		const roomId = await createRoom(initial.runtime, cards.id);
		const host = await connect(initial.url, roomId, "Aino", first.cookie);
		const guest = await connect(initial.url, roomId, "Pekka");
		await startGame([host, guest]);
		const hostId = host.state!.hostId;
		expect(JSON.stringify(host.state)).not.toContain(first.accountId);
		await initial.runtime.close();
		runtimes.splice(runtimes.indexOf(initial.runtime), 1);

		const restarted = await start([cards], path);
		const socket = io(restarted.url, { transports: ["websocket"], reconnection: false });
		try {
			const denied: Reply = await socket.timeout(2000).emitWithAck("join", { roomId, name: "Aino" });
			expect(denied.ok).toBe(false);
		}
		finally { socket.disconnect(); }
		const returning = await connect(restarted.url, roomId, "Changed", accountSession(restarted.runtime, "return").cookie);
		expect(returning.state).toMatchObject({ me: hostId, hostId, running: true });
		const recoveredGuest = await connect(restarted.url, roomId, "Pekka");
		expect(recoveredGuest.state!.me).toBe(guest.state!.me);
		const saved = JSON.parse(restarted.runtime.store.all()[0]!) as { resultOwners: Record<string, { accountId?: string }> };
		expect(saved.resultOwners[hostId]?.accountId).toBe(first.accountId);
	});
});

const resultCards: typeof cards = {
	...cards,
	matchResult: function (match) {
		if (!match.ended || match.endedAt === undefined) { return null; }
		return {
			matchId: match.id!,
			endedAt: match.endedAt,
			participants: match.seats.map(seat => ({ personId: seat.personId, name: seat.name, outcome: seat.removed ? "left" : "unfinished" }))
		};
	}
};

describe("personal history persistence", function () {
	it("records signed-in and guest results once and delivers the guest result after room expiry", async function () {
		let timestamp = Date.now();
		const directory = mkdtempSync(join(tmpdir(), "kit-history-room-"));
		paths.push(directory);
		const path = join(directory, "rooms.sqlite");
		const { runtime, url } = await start([resultCards], path, 0, () => timestamp);
		const first = accountSession(runtime, "results");
		const response = await runtime.app.inject("/api/account");
		const guestCookie = String(response.headers["set-cookie"]).split(";")[0]!;
		const guestId = tokenDigest(guestCookie.split("=")[1]!);
		const roomId = await createRoom(runtime, cards.id);
		const host = await connect(url, roomId, "Aino", first.cookie);
		const guest = await connect(url, roomId, "Pekka", guestCookie);
		await startGame([host, guest]);
		const command = { id: randomUUID(), revision: host.state!.revision, action: { kind: "lobby", endRunning: true } };
		expect(await host.socket.emitWithAck("command", command)).toEqual({ ok: true });
		expect(await host.socket.emitWithAck("command", command)).toEqual({ ok: true });
		const left = [guest, host].map(client => once(runtime.io.sockets.sockets.get(client.socket.id!)!, "disconnect"));
		guest.socket.disconnect(); host.socket.disconnect();
		await Promise.all(left);
		timestamp += 31 * 60 * 1000;
		await waitFor(() => runtime.store.all().length === 0);
		expect(runtime.store.history.list(first.accountId)).toEqual([
			expect.objectContaining({ gameId: cards.id, outcome: "unfinished", opponents: [{ name: "Pekka", computer: false }] })
		]);
		expect(runtime.store.history.available(guestId, timestamp)).toEqual([
			expect.objectContaining({ result: expect.objectContaining({ outcome: "unfinished", opponents: [{ name: "Aino", computer: false }] }) })
		]);
		expect(runtime.store.history.available(guestId, timestamp + 30 * 60 * 1000)).toEqual([]);
		await runtime.close();
		runtimes.splice(runtimes.indexOf(runtime), 1);
		const restarted = await start([resultCards], path, 0, () => timestamp);
		expect(restarted.runtime.store.history.list(first.accountId)).toHaveLength(1);
		expect(restarted.runtime.store.history.available(guestId, timestamp)).toHaveLength(1);
	});
	it.each(["human", "computer"])("captures the final %s move", async function (finisher) {
		const decisive: typeof cards = {
			...resultCards,
			start: function (id, players, lobby, random, now) {
				const step = cards.start(id, players, lobby, random, now);
				step.match.active = finisher === "computer" ? 1 : 0;
				return step;
			},
			apply: (match, _seat, _action, _random, now) => ({ match: { ...match, ended: true, endedAt: now } }),
			computers: { names: ["Kone"], fallbackName: () => "Kone", delayMs: 20, action: () => ({ type: "pass" }) }
		};
		const { runtime, url } = await start([decisive]);
		const account = accountSession(runtime, "final");
		const roomId = await createRoom(runtime, cards.id);
		const host = await connect(url, roomId, "Aino", account.cookie);
		expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true });
		await startGame([host]);
		if (finisher === "human") {
			expect(await act(host, { kind: "game", action: { type: "pass" } })).toEqual({ ok: true });
		}
		await waitFor(() => runtime.store.history.list(account.accountId).length === 1);
		expect(runtime.store.history.list(account.accountId)[0]?.opponents).toEqual([{ name: "Kone", computer: true }]);
	});
});
