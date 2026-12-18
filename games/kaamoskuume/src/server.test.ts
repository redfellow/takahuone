import { afterEach, describe, expect, it } from "vitest";
import { io, type Socket } from "socket.io-client";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { Reply } from "@takahuone/kit/protocol";
import { createRuntime, type Runtime, type RuntimeOptions } from "@takahuone/kit/server";
import type { LobbyView, RoomAction, RoomView } from "./protocol";
import { createMatch, endMatch } from "./rules/index";
import { kaamoskuume } from "./server";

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
	const runtime = await createRuntime(path, [kaamoskuume], { countdownMs: 20, now: () => Date.now() + offset, testHooks: true, ...options }); runtimes.push(runtime);
	return { runtime, url: await runtime.app.listen({ port: 0, host: "127.0.0.1" }) };
}
async function createRoom(runtime: Runtime): Promise<string> {
	return (await runtime.app.inject({ method: "POST", url: "/api/rooms", payload: { gameId: kaamoskuume.id } })).json<{ id: string }>().id;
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
async function forceDice(runtime: Runtime, roomId: string, dice: number[]): Promise<void> {
	expect((await runtime.app.inject({ method: "POST", url: "/api/test/kaamos-dice", payload: { roomId, dice } })).statusCode).toBe(200);
}
const roll: RoomAction = { kind: "game", action: { type: "roll", turnBack: false } };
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

describe("a match", function () {
	it("plays forced dice, refuses wrong moves and repeats a command only once", async function () {
		const { runtime, url } = await start();
		const room = await createRoom(runtime);
		const group = [await connect(url, room, "Aino"), await connect(url, room, "Eero")];
		await startGame(group);
		const first = active(group);
		const other = group.find(client => client !== first)!;
		expect(await act(other, roll)).toEqual({ ok: false, error: "Ei ole sinun vuorosi." });
		expect(await act(first, { kind: "game", action: { type: "taxi" } } as unknown as RoomAction)).toEqual({ ok: false, error: "Virheellinen toiminto." });
		await forceDice(runtime, room, [2, 3]);
		const id = randomUUID();
		const { revision } = first.state!;
		expect(await act(first, roll, id)).toEqual({ ok: true });
		await waitFor(() => first.state!.revision > revision);
		expect(first.state!.match!.seats.find(seat => seat.personId === first.state!.me)!.place).toBe(4);
		expect(await act(first, roll, id, revision)).toEqual({ ok: true });
		expect(first.state!.match!.turn.phase).toBe("dig");
		expect(await act(first, { kind: "game", action: { type: "take" } }, randomUUID(), revision)).toMatchObject({ ok: false });
	});
	it("continues after a restart", async function () {
		const folder = mkdtempSync(join(tmpdir(), "kaamos-")); paths.push(folder);
		const path = join(folder, "test.sqlite");
		const before = await start(path);
		const room = await createRoom(before.runtime);
		const group = [await connect(before.url, room, "Aino"), await connect(before.url, room, "Eero")];
		await startGame(group);
		const mover = active(group);
		const started = mover.state!.revision;
		expect(await act(mover, roll)).toEqual({ ok: true });
		await waitFor(() => mover.state!.revision > started);
		const { trail, turn, seats } = mover.state!.match!;
		for (const client of group) { client.socket.disconnect(); }
		await before.runtime.close(); runtimes.splice(0);
		const after = await start(path);
		const back = await connect(after.url, room, "x", mover.token);
		expect(back.state!.match).toMatchObject({ trail, turn, seats });
		const { revision } = back.state!;
		expect(await act(back, { kind: "game", action: { type: "take" } })).toEqual({ ok: true });
		await waitFor(() => back.state!.revision > revision);
		expect(back.state!.match!.turn.phase).toBe("roll");
	});
	it("lets the host skip an absent player and go on without them", async function () {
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
		expect(host.state!.running).toBe(true);
	});
});

describe("notices", function () {
	it("do not claim that everyone got home when the wolves came before the burial", function () {
		const match = createMatch("n", [{ id: "a", name: "Aino" }, { id: "b", name: "Eero" }], () => 0, 0);
		const [first, second] = [match.seats[0]!.id, match.seats[1]!.id];
		match.torches = 0;
		Object.assign(match.seats[0]!.digger, { place: 0, turned: true });
		Object.assign(match.seats[1]!.digger, { place: 9, load: [[{ level: 1, value: 1 }], [{ level: 3, value: 9 }]] });
		const caught = kaamoskuume.apply(match, first, { type: "roll", turnBack: false }, () => 0, 1);
		expect(caught.notice).toContain("sudet hyökkäsivät");
		const buried = kaamoskuume.apply(caught.match, second, { type: "bury", order: [1, 0] }, () => 0, 2);
		expect(buried.notice).toContain("haudattu");
	});
});

describe("computer prospectors", function () {
	it("finish a match while a spectator receives no hidden value", async function () {
		const { runtime, url } = await start(":memory:", { computerDelayMs: 0, countdownMs: 400 });
		const room = await createRoom(runtime);
		const host = await connect(url, room, "Aino");
		expect(await act(host, { kind: "stand" })).toEqual({ ok: true });
		for (let count = 0; count < 3; count++) {
			expect(await act(host, { kind: "add-computer" })).toEqual({ ok: true });
		}
		await waitFor(() => host.state!.match?.endReason === "finished", 20000);
		// The footer is ahead of the table, so it must not give the winner away.
		expect(host.state!.notice).toBe("Viimeinen retki on ohi. Kullat punnitaan kämpällä.");
		expect(host.received.length).toBeGreaterThan(50);
		const early = host.received.filter(state => state !== "null" && (JSON.parse(state) as { results: unknown[] }).results.length === 0);
		expect(early.length).toBeGreaterThan(5);
		expect(early.some(state => state.includes("\"value\""))).toBe(false);
	}, 25000);
});

describe("personal match results", function () {
	const people = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }];

	it("records all declared co-winners and the other player's loss", function () {
		const match = createMatch("expedition", people, () => 0, 0);
		expect(kaamoskuume.matchResult!(match)).toBeNull();
		match.endReason = "finished";
		match.endedAt = 30;
		match.winnerSeatIds = match.seats.filter(seat => seat.personId !== "c").map(seat => seat.id);
		const result = kaamoskuume.matchResult!(match)!;
		expect(result).toMatchObject({ matchId: "expedition", endedAt: 30 });
		expect(result.participants.toSorted((one, other) => one.personId.localeCompare(other.personId))).toEqual([
			{ personId: "a", name: "A", outcome: "shared-win" },
			{ personId: "b", name: "B", outcome: "shared-win" },
			{ personId: "c", name: "C", outcome: "loss" }
		]);
	});

	it("records an expedition ended by the host as unfinished", function () {
		const match = endMatch(createMatch("expedition", people, () => 0, 0), 30);
		expect(kaamoskuume.matchResult!(match)?.participants.map(player => player.outcome)).toEqual(["unfinished", "unfinished", "unfinished"]);
	});
});

describe("an own coaster", function () {
	it("can be chosen at the table by someone who has one, and only then", function () {
		const lobby = kaamoskuume.newLobby();
		kaamoskuume.welcome(lobby, "aino", [], []);
		const seated = { personId: "aino", host: true, seated: ["aino"], playing: false, countdownAt: null };
		expect((kaamoskuume.viewLobby(lobby, seated) as LobbyView).ownCoaster).toBeNull();
		expect(() => kaamoskuume.choose(lobby, { kind: "use-coaster" }, seated, null)).toThrow("Lisää ensin oma lasinalunen profiiliisi.");
		const signedIn = { ...seated, coasterId: "c0a57e75-0000-4000-8000-000000000001" };
		expect((kaamoskuume.viewLobby(lobby, signedIn) as LobbyView).ownCoaster).toBe(signedIn.coasterId);
		kaamoskuume.choose(lobby, { kind: "use-coaster" }, signedIn, null);
		expect(lobby.looks.aino!.coasterId).toBe(signedIn.coasterId);
		kaamoskuume.choose(lobby, { kind: "set-character", character: 2 }, signedIn, null);
		expect(lobby.looks.aino!.coasterId).toBeUndefined();
		expect(() => kaamoskuume.choose(lobby, { kind: "use-coaster" }, { ...signedIn, playing: true }, null)).toThrow();
	});
});
