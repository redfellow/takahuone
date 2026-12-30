import { afterEach, describe, expect, it } from "vitest";
import { io, type Socket } from "socket.io-client";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { Reply } from "@takahuone/kit/protocol";
import { createRuntime, type Runtime, type RuntimeOptions } from "@takahuone/kit/server";
import type { RoomAction, RoomView } from "./protocol";
import { applyAction, createMatch, endMatch, legalClaims, removeSeat, type GameAction } from "./rules/index";
import { sauna } from "./server";

interface Client { socket: Socket; state: RoomView | null; token: string }
const runtimes: Runtime[] = [];
const clients: Client[] = [];
const paths: string[] = [];
let offset = 0;
async function waitFor(predicate: () => boolean, ms = 4000): Promise<void> {
	const deadline = Date.now() + ms;
	while (!predicate()) {
		if (Date.now() > deadline) { throw new Error("Timed out waiting for server state"); }
		await new Promise(function (done) { setTimeout(done, 5); });
	}
}
async function start(path = ":memory:", options: RuntimeOptions = {}): Promise<{ runtime: Runtime; url: string }> {
	const runtime = await createRuntime(path, [sauna], { countdownMs: 20, now: () => Date.now() + offset, ...options }); runtimes.push(runtime);
	return { runtime, url: await runtime.app.listen({ port: 0, host: "127.0.0.1" }) };
}
async function createRoom(runtime: Runtime): Promise<string> {
	return (await runtime.app.inject({ method: "POST", url: "/api/rooms", payload: { gameId: sauna.id } })).json<{ id: string }>().id;
}
async function connect(url: string, roomId: string, name: string, token?: string): Promise<Client> {
	const socket = io(url, { transports: ["websocket"], reconnection: false });
	const client: Client = { socket, state: null, token: "" }; clients.push(client);
	socket.on("state", function (state: RoomView) { client.state = state; });
	const reply = await socket.emitWithAck("join", { roomId, name, token }) as Reply;
	expect(reply).toMatchObject({ ok: true });
	if (reply.ok) { client.token = reply.token!; }
	await waitFor(() => client.state !== null);
	return client;
}
async function act(client: Client, action: RoomAction, id = randomUUID(), revision = client.state!.revision): Promise<Reply> {
	const reply = await client.socket.emitWithAck("command", { id, revision, action }) as Reply;
	if (reply.ok && client.state!.revision === revision) { await waitFor(() => client.state!.revision > revision); }
	return reply;
}
async function synced(group: readonly Client[]): Promise<void> {
	const newest = Math.max(...group.map(client => client.state!.revision));
	await waitFor(() => group.every(client => client.state!.revision >= newest));
}
async function startGame(group: readonly Client[]): Promise<void> {
	for (const client of group) { await synced(group); expect(await act(client, { kind: "ready", ready: true })).toEqual({ ok: true }); }
	await waitFor(() => group.every(client => client.state!.match !== null));
}
function game(action: GameAction): RoomAction { return { kind: "game", action }; }
/** Each player's client, the one in turn first. */
function inTurn(group: readonly Client[]): Client[] {
	const { seats, turn } = group[0]!.state!.match!;
	const first = seats.findIndex(seat => seat.id === turn.seatId);
	return seats.map((_, index) => group.find(client => client.state!.me === seats[(first + index) % seats.length]!.personId)!);
}
function anyPlay(client: Client): RoomAction {
	const { hand, pile } = client.state!.match!;
	const { suits, ranks } = legalClaims(pile.at(-1)?.claim ?? null);
	return game({ type: "play", card: hand[0]!.id, claim: { suit: suits[0]!, rank: ranks[0]! } });
}
async function table(count: number, path?: string): Promise<{ runtime: Runtime; url: string; room: string; group: Client[] }> {
	const { runtime, url } = await start(path);
	const room = await createRoom(runtime);
	const group: Client[] = [];
	for (const name of ["Aino", "Eero", "Satu", "Ville"].slice(0, count)) { group.push(await connect(url, room, name)); }
	return { runtime, url, room, group };
}
afterEach(async function () {
	offset = 0;
	for (const client of clients.splice(0)) { client.socket.disconnect(); }
	for (const runtime of runtimes.splice(0)) { await runtime.close(); }
	for (const path of paths.splice(0)) { rmSync(path, { recursive: true, force: true }); }
});

describe("the lobby", function () {
	it("lets only the host choose the length, which clears everyone's readiness", async function () {
		const { group } = await table(2);
		const [host, guest] = group as [Client, Client];
		await synced(group);
		expect(await act(guest, { kind: "choice", choice: { kind: "set-mode", mode: "short" } })).toEqual({ ok: false, error: "Vain isäntä voi valita pelin pituuden." });
		expect(await act(guest, { kind: "ready", ready: true })).toEqual({ ok: true });
		await synced(group);
		expect(await act(host, { kind: "choice", choice: { kind: "set-mode", mode: "short" } })).toEqual({ ok: true });
		expect(host.state!.members.some(member => member.ready)).toBe(false);
		await synced(group);
		await startGame(group);
		expect(host.state!.match).toMatchObject({ mode: "short", deck: 20 });
	});
	it("gives seated players different looks and refuses a taken character", async function () {
		const { group } = await table(4);
		await synced(group);
		const looks = Object.values(group[0]!.state!.lobby.looks);
		expect(new Set(looks.map(look => look.character)).size).toBe(4);
		expect(new Set(looks.map(look => look.colour)).size).toBe(4);
		expect(await act(group[0]!, { kind: "choice", choice: { kind: "set-character", character: looks[1]!.character } })).toEqual({ ok: false, error: "Toinen pelaaja valitsi jo tämän hahmon." });
	});
});

describe("a match", function () {
	it("keeps the pause, takes a challenge during it, and refuses a late one made from an old view", async function () {
		const { group } = await table(3);
		await startGame(group);
		const [first, second, third] = inTurn(group) as [Client, Client, Client];
		expect(await act(second, anyPlay(second))).toEqual({ ok: false, error: "Ei ole sinun vuorosi." });
		expect(await act(first, game({ type: "play", card: first.state!.match!.hand[0]!.id, claim: { suit: "ash", rank: 1 } } as unknown as GameAction))).toEqual({ ok: false, error: "Virheellinen toiminto." });
		expect(await act(first, anyPlay(first))).toEqual({ ok: true });
		await synced(group);
		expect(await act(second, anyPlay(second))).toMatchObject({ ok: false, error: expect.stringContaining("Odota hetki") as string });
		const old = third.state!.revision;
		offset = 3100;
		expect(await act(second, anyPlay(second))).toEqual({ ok: true });
		await synced(group);
		expect(await act(third, game({ type: "challenge", trait: "rank" }), randomUUID(), old)).toEqual({ ok: false, error: "Tilanne muuttui. Tarkista valinta ja yritä uudelleen." });
		expect(await act(third, game({ type: "challenge", trait: "rank" }))).toEqual({ ok: true });
		expect(third.state!.match!.log.at(-1)).toMatchObject({ type: "challenge", cards: 2 });
	});
	it("applies a repeated command once", async function () {
		const { group } = await table(2);
		await startGame(group);
		const [first] = inTurn(group) as [Client];
		const id = randomUUID();
		const { revision } = first.state!;
		const move = anyPlay(first);
		expect(await act(first, move, id, revision)).toEqual({ ok: true });
		expect(await act(first, move, id, revision)).toEqual({ ok: true });
		expect(first.state!.match!.hand).toHaveLength(5);
	});
	it("goes on after a restart, with the same hands", async function () {
		const folder = mkdtempSync(join(tmpdir(), "takahuone-sauna-")); paths.push(folder);
		const path = join(folder, "rooms.sqlite");
		const { runtime, room, group } = await table(2, path);
		await startGame(group);
		const [first, second] = inTurn(group) as [Client, Client];
		expect(await act(first, anyPlay(first))).toEqual({ ok: true });
		await synced(group);
		const before = second.state!.match!;
		const name = second.state!.members.find(member => member.id === second.state!.me)!.name;
		for (const client of group) { client.socket.disconnect(); }
		await runtime.close(); runtimes.splice(0);
		const again = await connect((await start(path)).url, room, name, second.token);
		expect(again.state!.match).toEqual(before);
		expect(await act(again, game({ type: "challenge", trait: "suit" }))).toEqual({ ok: true });
	});
	it("shows a spectator no cards", async function () {
		const { url, room, group } = await table(2);
		await startGame(group);
		const watcher = await connect(url, room, "Katri");
		expect(watcher.state!.match!.hand).toEqual([]);
		expect(await act(watcher, game({ type: "challenge", trait: "rank" }))).toMatchObject({ ok: false });
	});
	it("is played by computers, who keep the pause even when the deployment hurries them", async function () {
		const { runtime, url } = await start(":memory:", { computerDelayMs: 10 });
		const host = await connect(url, await createRoom(runtime), "Aino");
		for (let count = 0; count < 2; count++) { expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true }); }
		await startGame([host]);
		await waitFor(() => host.state!.match!.pile.length > 0 || host.state!.match!.turn.seatId === "s0" || host.state!.match!.log.length > 1);
		if (host.state!.match!.turn.seatId === "s0") { offset += 5000; expect(await act(host, anyPlay(host))).toEqual({ ok: true }); }
		const { log, turn } = host.state!.match!;
		if (log.at(-1)!.type === "play") { expect(turn.openAt - turn.lastActionAt).toBe(3000); }
		// A hurried computer may challenge at once, but nobody plays or passes before the pause is over.
		await new Promise(function (done) { setTimeout(done, 300); });
		expect(host.state!.match!.log.slice(log.length).map(event => event.type).filter(type => type === "play" || type === "pass")).toEqual([]);
		const seen = host.state!.match!.log.length;
		await waitFor(() => host.state!.match!.log.length > seen || host.state!.match!.turn.seatId === "s0", 9000);
	}, 15000);
});

describe("results", function () {
	const people = [{ id: "a", name: "Aino" }, { id: "b", name: "Eero" }, { id: "c", name: "Satu" }];
	it("tell wins, losses, departures and unfinished matches", function () {
		const match = createMatch("m", people, () => 0, 0);
		expect(sauna.matchResult!(match)).toBeNull();
		expect(sauna.matchResult!(endMatch(match, 9))!.participants.map(entry => entry.outcome)).toEqual(["unfinished", "unfinished", "unfinished"]);
		const left = removeSeat(match, "s2", 1);
		left.deck = left.deck.slice(0, 1);
		const ended = applyAction(left, "s0", { type: "pass" }, 5);
		expect(sauna.matchResult!(ended)).toMatchObject({ matchId: "m", endedAt: 5, participants: [{ outcome: "loss" }, { outcome: "win" }, { outcome: "left" }] });
	});
	it("follow the pause before a computer plays, and time to look at a challenged card", function () {
		const match = createMatch("m", people, () => 0, 0);
		const played = applyAction(match, "s0", { type: "play", card: match.seats[0]!.hand[0]!.id, claim: { suit: "tar", rank: 1 } }, 1000);
		const { notBefore } = sauna.computers!;
		expect(notBefore!(match)).toBe(0);
		expect(notBefore!(played)).toBeGreaterThan(played.turn.openAt);
		expect(notBefore!(applyAction(played, "s2", { type: "challenge", trait: "rank" }, 2000))).toBeGreaterThan(2000);
	});
});
