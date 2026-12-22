import { afterEach, describe, expect, it } from "vitest";
import { io, type Socket } from "socket.io-client";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { Reply } from "@takahuone/kit/protocol";
import { createRuntime, type Runtime, type RuntimeOptions } from "@takahuone/kit/server";
import type { LobbyView, RoomAction, RoomView } from "./protocol";
import { applyAction, createMatch, endMatch } from "./rules/index";
import type { MatchView } from "./rules/view";
import { snagari } from "./server";

interface Client { socket: Socket; state: RoomView | null; token: string; received: string[] }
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
	const runtime = await createRuntime(path, [snagari], { countdownMs: 20, now: () => Date.now() + offset, testHooks: true, ...options }); runtimes.push(runtime);
	return { runtime, url: await runtime.app.listen({ port: 0, host: "127.0.0.1" }) };
}
async function createRoom(runtime: Runtime): Promise<string> {
	return (await runtime.app.inject({ method: "POST", url: "/api/rooms", payload: { gameId: snagari.id } })).json<{ id: string }>().id;
}
async function connect(url: string, roomId: string, name: string, token?: string): Promise<Client> {
	const socket = io(url, { transports: ["websocket"], reconnection: false });
	const client: Client = { socket, state: null, token: "", received: [] }; clients.push(client);
	socket.on("state", function (state: RoomView) { client.state = state; client.received.push(JSON.stringify(state.match)); });
	const reply = await socket.emitWithAck("join", { roomId, name, token }) as Reply;
	expect(reply).toMatchObject({ ok: true });
	if (reply.ok) { client.token = reply.token!; }
	await waitFor(() => client.state !== null);
	return client;
}
async function act(client: Client, action: RoomAction, id = randomUUID(), revision = client.state!.revision): Promise<Reply> {
	const reply = await client.socket.emitWithAck("command", { id, revision, action }) as Reply;
	// A repeated command changes nothing, so only a new one brings a newer state.
	if (reply.ok && client.state!.revision === revision) { await waitFor(() => client.state!.revision > revision); }
	return reply;
}
async function synced(group: Client[]): Promise<void> {
	const newest = Math.max(...group.map(client => client.state!.revision));
	await waitFor(() => group.every(client => client.state!.revision >= newest));
}
async function startGame(group: Client[]): Promise<void> {
	for (const client of group) { await synced(group); expect(await act(client, { kind: "ready", ready: true })).toEqual({ ok: true }); }
	await waitFor(() => group.every(client => client.state!.match !== null));
}
function activeId(client: Client): string { const { seats, turn } = client.state!.match!; return seats.find(seat => seat.id === turn.seatId)!.personId; }
function active(group: Client[]): Client { return group.find(client => client.state!.me === activeId(group[0]!))!; }
async function forceCards(runtime: Runtime, roomId: string, cards: number[], match = false): Promise<void> {
	expect((await runtime.app.inject({ method: "POST", url: "/api/test/snagari-cards", payload: { roomId, cards, match } })).statusCode).toBe(200);
}
const draw: RoomAction = { kind: "game", action: { type: "draw" } };
afterEach(async function () {
	offset = 0;
	for (const client of clients.splice(0)) { client.socket.disconnect(); }
	for (const runtime of runtimes.splice(0)) { await runtime.close(); }
	for (const path of paths.splice(0)) { rmSync(path, { recursive: true, force: true }); }
});

describe("looks", function () {
	it("gives six seated players different colours and characters", async function () {
		const { runtime, url } = await start();
		const room = await createRoom(runtime);
		const group: Client[] = [];
		for (const name of ["Aino", "Eero", "Satu", "Ville", "Olli", "Meri"]) { group.push(await connect(url, room, name)); }
		await synced(group);
		const looks = Object.values(group[0]!.state!.lobby.looks);
		expect(new Set(looks.map(look => look.colour)).size).toBe(6);
		expect(new Set(looks.map(look => look.character)).size).toBe(6);
	});
	it("lets a seated player choose a free character without clearing readiness, and refuses a taken one", async function () {
		const { runtime, url } = await start();
		const room = await createRoom(runtime);
		const host = await connect(url, room, "Aino");
		const guest = await connect(url, room, "Eero");
		await synced([host, guest]);
		const taken = host.state!.lobby.looks[host.state!.me]!.character;
		expect(guest.state!.lobby.characterChoices).not.toContain(taken);
		expect(await act(guest, { kind: "ready", ready: true })).toEqual({ ok: true });
		expect(await act(guest, { kind: "choice", choice: { kind: "set-character", character: 9 } })).toEqual({ ok: true });
		await waitFor(() => host.state!.lobby.looks[guest.state!.me]!.character === 9);
		expect(host.state!.members.find(member => member.id === guest.state!.me)).toMatchObject({ ready: true });
		expect(await act(guest, { kind: "choice", choice: { kind: "set-character", character: taken } })).toEqual({ ok: false, error: "Toinen pelaaja valitsi jo tämän hahmon." });
	});
	it("gives a free character to someone who sits down with a taken one", async function () {
		const { runtime, url } = await start();
		const room = await createRoom(runtime);
		const host = await connect(url, room, "Aino");
		const guest = await connect(url, room, "Eero");
		const own = guest.state!.lobby.looks[guest.state!.me]!.character;
		expect(await act(guest, { kind: "stand" })).toEqual({ ok: true });
		await synced([host, guest]);
		expect(await act(host, { kind: "choice", choice: { kind: "set-character", character: own } })).toEqual({ ok: true });
		await synced([host, guest]);
		expect(await act(guest, { kind: "sit" })).toEqual({ ok: true });
		await waitFor(() => guest.state!.lobby.looks[guest.state!.me]!.character !== own);
	});
});

describe("the computers' level", function () {
	it("is easy at first, the host's to change in the lobby, and kept for the match", async function () {
		const { runtime, url } = await start();
		const room = await createRoom(runtime);
		const host = await connect(url, room, "Aino");
		const guest = await connect(url, room, "Eero");
		await synced([host, guest]);
		expect(host.state!.lobby.computers).toBe("easy");
		const hard: RoomAction = { kind: "choice", choice: { kind: "set-computers", level: "hard" } };
		expect(await act(guest, hard)).toEqual({ ok: false, error: "Vain isäntä voi valita tietokonemyyjien tason." });
		expect(await act(host, hard)).toEqual({ ok: true });
		await waitFor(() => guest.state!.lobby.computers === "hard");
		await startGame([host, guest]);
		expect(await act(host, { kind: "choice", choice: { kind: "set-computers", level: "easy" } })).toMatchObject({ ok: false });
	});
	it("is easy in lobbies and matches stored before the choice", function () {
		expect(snagari.restoreLobby({ looks: {} } as never)).toEqual({ looks: {}, computers: "easy" });
		const match = createMatch("old", [{ id: "a", name: "A" }, { id: "b", name: "B" }], () => 0, 0);
		delete match.computers;
		expect(snagari.computers!.action(match, match.seats[0]!.personId)).toEqual({ type: "draw" });
	});
});

describe("a match", function () {
	it("deals forced cards, hides each player's own and every held one from a spectator", async function () {
		const { runtime, url } = await start();
		const room = await createRoom(runtime);
		const group = [await connect(url, room, "Aino"), await connect(url, room, "Eero")];
		const watcher = await connect(url, room, "Satu");
		await synced([...group, watcher]);
		expect(await act(watcher, { kind: "stand" })).toEqual({ ok: true });
		await forceCards(runtime, room, [0, 3, 15, 6], true);
		await startGame(group);
		await synced([...group, watcher]);
		function kitchen(client: Client): (number | null)[] { return client.state!.match!.kitchen.map(entry => entry.card?.id ?? null); }
		expect(kitchen(group[0]!)).toEqual([null, 3, 15]);
		expect(kitchen(group[1]!)).toEqual([0, null, 15]);
		expect(kitchen(watcher)).toEqual([null, null, 15]);
		expect(active(group)).toBe(group[0]);
		expect(await act(group[1]!, draw)).toEqual({ ok: false, error: "Ei ole sinun vuorosi." });
		expect(await act(group[0]!, { kind: "game", action: { type: "taxi" } } as unknown as RoomAction)).toEqual({ ok: false, error: "Virheellinen toiminto." });
		const id = randomUUID();
		const { revision } = group[0]!.state!;
		expect(await act(group[0]!, draw, id, revision)).toEqual({ ok: true });
		expect(await act(group[0]!, draw, id, revision)).toEqual({ ok: true });
		expect(group[0]!.state!.match).toMatchObject({ left: 27, drawn: { id: 6 }, turn: { phase: "order" } });
	});
	it("continues after a restart", async function () {
		const folder = mkdtempSync(join(tmpdir(), "snagari-")); paths.push(folder);
		const path = join(folder, "test.sqlite");
		const before = await start(path);
		const room = await createRoom(before.runtime);
		const group = [await connect(before.url, room, "Aino"), await connect(before.url, room, "Eero")];
		await forceCards(before.runtime, room, [0, 3, 15, 6], true);
		await startGame(group);
		expect(await act(group[0]!, draw)).toEqual({ ok: true });
		const { kitchen, drawn, turn } = group[0]!.state!.match!;
		for (const client of group) { client.socket.disconnect(); }
		await before.runtime.close(); runtimes.splice(0);
		const after = await start(path);
		const back = await connect(after.url, room, "x", group[0]!.token);
		expect(back.state!.match).toMatchObject({ kitchen, drawn, turn });
		expect(await act(back, { kind: "game", action: { type: "sell", side: 1 } })).toEqual({ ok: true });
		expect(back.state!.match!.orders).toMatchObject([{ card: { id: 6 }, side: 1 }]);
	});
	it("lets the host skip an idle player and go on without an absent one", async function () {
		const { runtime, url } = await start();
		const room = await createRoom(runtime);
		const group = [await connect(url, room, "Aino"), await connect(url, room, "Eero"), await connect(url, room, "Satu")];
		const host = group[0]!;
		await startGame(group);
		offset = 61000;
		const { seatId } = host.state!.match!.turn;
		expect(await act(host, { kind: "skip-turn" })).toEqual({ ok: true });
		await waitFor(() => host.state!.match!.turn.seatId !== seatId);
		const gone = group[2]!.state!.me;
		group[2]!.socket.disconnect();
		await waitFor(() => !host.state!.members.find(member => member.id === gone)!.online);
		expect(await act(host, { kind: "remove", seatId: host.state!.match!.seats.find(seat => seat.personId === gone)!.id })).toEqual({ ok: true });
		await waitFor(() => host.state!.match!.seats.some(seat => seat.removed));
		expect(host.state!.match!.kitchen).toHaveLength(3);
		expect(host.state!.running).toBe(true);
	});
});

describe("computer sellers", function () {
	it("finish a match while a spectator sees no held card before the bell", async function () {
		const { runtime, url } = await start(":memory:", { computerDelayMs: 0, countdownMs: 400 });
		const room = await createRoom(runtime);
		const host = await connect(url, room, "Aino");
		expect(await act(host, { kind: "stand" })).toEqual({ ok: true });
		for (let count = 0; count < 3; count++) { expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true }); }
		await waitFor(() => host.state!.match?.endReason === "finished", 20000);
		// The footer must not give the winner away before the bell has been seen.
		expect(host.state!.notice).toBe("Luukku kiinni! Pomo laskee illan haukut.");
		const views = host.received.filter(state => state !== "null").map(state => JSON.parse(state) as MatchView);
		expect(views.length).toBeGreaterThan(20);
		expect(views.flatMap(view => view.kitchen).every(entry => entry.card === null)).toBe(true);
	}, 25000);
});

describe("personal match results", function () {
	const people = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }];
	it("records winners, losers and those who left", function () {
		const match = createMatch("night", people, () => 0, 0);
		expect(snagari.matchResult!(match)).toBeNull();
		Object.assign(match, { endReason: "finished", endedAt: 30, winnerSeatIds: ["s0"] });
		match.seats[2]!.removed = true;
		expect(snagari.matchResult!(match)!.participants.map(player => player.outcome)).toEqual(["win", "loss", "left"]);
	});
	it("records an evening ended by the host as unfinished", function () {
		expect(snagari.matchResult!(endMatch(createMatch("night", people, () => 0, 0), 30))?.participants.map(player => player.outcome)).toEqual(["unfinished", "unfinished", "unfinished"]);
	});
});

describe("notices", function () {
	it("tell who was scolded", function () {
		let match = createMatch("n", [{ id: "a", name: "Aino" }, { id: "b", name: "Eero" }], () => 0, 0);
		while (match.orders.length === 0) { match = applyAction(match, match.turn.seatId, match.turn.phase === "choose" ? { type: "draw" } : { type: "sell", side: 0 }, () => 0, 1); }
		const { notice, match: after } = snagari.apply(match, match.turn.seatId, { type: "bell" }, () => 0, 2);
		expect(notice).toBe(`${after.seats.find(seat => seat.scoldings.length)!.name} sai haukut. Uusi kierros!`);
	});
});

describe("an own coaster", function () {
	it("can be chosen at the table by someone who has one, and only then", function () {
		const lobby = snagari.newLobby();
		snagari.welcome(lobby, "aino", [], []);
		const seated = { personId: "aino", host: true, seated: ["aino"], playing: false, countdownAt: null };
		expect((snagari.viewLobby(lobby, seated) as LobbyView).ownCoaster).toBeNull();
		expect(() => snagari.choose(lobby, { kind: "use-coaster" }, seated, null)).toThrow("Lisää ensin oma lasinalunen profiiliisi.");
		const signedIn = { ...seated, coasterId: "c0a57e75-0000-4000-8000-000000000001" };
		expect((snagari.viewLobby(lobby, signedIn) as LobbyView).ownCoaster).toBe(signedIn.coasterId);
		snagari.choose(lobby, { kind: "use-coaster" }, signedIn, null);
		expect(lobby.looks.aino!.coasterId).toBe(signedIn.coasterId);
		snagari.choose(lobby, { kind: "set-character", character: 2 }, signedIn, null);
		expect(lobby.looks.aino!.coasterId).toBeUndefined();
		expect(() => snagari.choose(lobby, { kind: "use-coaster" }, { ...signedIn, playing: true }, null)).toThrow();
	});
});
