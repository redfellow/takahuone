// The room host with two small fake games. Games' own tests cover the room rules with real matches.
import { afterEach, describe, expect, it, vi } from "vitest";
import { io, type Socket } from "socket.io-client";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireCondition } from "../index";
import type { Reply, RoomAction, RoomView } from "../protocol";
import { createRuntime, type GameServer, type MatchSeat, type Runtime } from "./index";

interface CardMatch { seats: MatchSeat[]; hands: Record<string, string>; active: number; ended: boolean }
interface CardLobby { stake: number }
/** A two-player card game whose hands are hidden: each person sees only their own. */
const cards: GameServer<CardMatch, CardLobby, { type: "pass" }, { kind: "set-stake"; stake: number }> = {
	id: "cards",
	seats: { min: 2, max: 2 },
	actionSchema: z.object({ type: z.literal("pass") }),
	choiceSchema: z.object({ kind: z.literal("set-stake"), stake: z.number().int() }),
	ownChoices: new Set(),
	notices: { welcome: "Kortit jakoon.", lobby: "Uusi jako." },
	newLobby: () => ({ stake: 1 }),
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
	start: (_id, people) => ({ match: { seats: people.map((person, index) => ({ id: `s${index}`, personId: person.id, name: person.name, removed: false })), hands: Object.fromEntries(people.map(person => [person.id, `salainen käsi ${person.name}`])), active: 0, ended: false } }),
	apply: match => ({ match: { ...match, active: 1 - match.active } }),
	viewMatch: (match, personId) => ({ seats: match.seats, active: match.active, hand: match.hands[personId] ?? null }),
	seatsOf: match => match.seats,
	activeSeat: match => match.seats[match.active]!,
	isEnded: match => match.ended,
	lastActionAt: () => 0,
	removeSeat: match => ({ match: { ...match, ended: true } }),
	end: match => ({ match: { ...match, ended: true } })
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
async function start(games: readonly [GameServer, ...GameServer[]], path = ":memory:"): Promise<{ runtime: Runtime; url: string }> {
	const runtime = await createRuntime(path, games, { countdownMs: 20 }); runtimes.push(runtime);
	return { runtime, url: await runtime.app.listen({ port: 0, host: "127.0.0.1" }) };
}
async function createRoom(runtime: Runtime, payload?: { gameId: string }): Promise<string> {
	const response = await runtime.app.inject({ method: "POST", url: "/api/rooms", payload });
	expect(response.statusCode).toBe(200);
	return response.json<{ id: string }>().id;
}
async function connect(url: string, roomId: string, name: string): Promise<Client> {
	const socket = io(url, { transports: ["websocket"], reconnection: false });
	const client: Client = { socket, state: null, received: [] }; clients.push(client);
	socket.onAny(function (...message: unknown[]) { client.received.push(JSON.stringify(message)); });
	socket.on("state", function (state: RoomView) { client.state = state; });
	expect(await socket.emitWithAck("join", { roomId, name }) as Reply).toMatchObject({ ok: true });
	await waitFor(() => client.state !== null);
	return client;
}
async function act(client: Client, action: RoomAction): Promise<Reply> {
	return await client.socket.emitWithAck("command", { id: randomUUID(), revision: client.state!.revision, action }) as Reply;
}
async function startGame(group: Client[]): Promise<void> {
	for (const client of group) { expect(await act(client, { kind: "ready", ready: true, key: client.state!.readyKey })).toEqual({ ok: true }); }
	await waitFor(() => clients.every(client => client.state!.match !== null));
}
afterEach(async function () {
	for (const client of clients.splice(0)) { client.socket.disconnect(); }
	for (const runtime of runtimes.splice(0)) { await runtime.close(); }
	for (const path of paths.splice(0)) { rmSync(path, { recursive: true, force: true }); }
});

describe("games in rooms", function () {
	it("creates a room for the named game, or for the first game when none is named", async function () {
		const { runtime, url } = await start([cards, coins]);
		const named = await connect(url, await createRoom(runtime, { gameId: "coins" }), "A");
		const unnamed = await connect(url, await createRoom(runtime), "A");
		expect(named.state!.gameId).toBe("coins");
		expect(unnamed.state!.gameId).toBe("cards");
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
		const roomId = await createRoom(runtime);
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
		const roomId = await createRoom(runtime);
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
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		const seen = b.state!.readyKey;
		expect(await act(a, { kind: "choice", choice: { kind: "set-stake", stake: 5 } })).toEqual({ ok: true });
		await waitFor(() => b.state!.readyKey === "5");
		expect((await act(b, { kind: "ready", ready: true, key: seen })).ok).toBe(false);
		expect((await act(b, { kind: "ready", ready: true, key: "5" })).ok).toBe(true);
	});
	it("refuses to skip a turn in a game that has no skipping", async function () {
		const { runtime, url } = await start([cards]);
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await waitFor(() => a.state!.members.length === 2);
		await startGame([a, b]);
		expect(await act(a, { kind: "skip-turn" })).toEqual({ ok: false, error: "Tässä pelissä vuoroa ei voi ohittaa." });
	});
	it("discards the rooms of a game it no longer hosts and restores the rest", async function () {
		const directory = mkdtempSync(join(tmpdir(), "kit-games-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start([cards, coins], path);
		const kept = await createRoom(first.runtime);
		const lost = await createRoom(first.runtime, { gameId: "coins" });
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
