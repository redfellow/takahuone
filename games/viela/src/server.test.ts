import { afterEach, describe, expect, it, vi } from "vitest";
import { io, type Socket } from "socket.io-client";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import Database from "better-sqlite3";
import type { Reply } from "@takahuone/kit/protocol";
import { createRuntime, type Runtime, type RuntimeOptions } from "@takahuone/kit/server";
import type { LobbyView, PlayerLook, RoomAction, RoomView } from "./protocol";
import { createMatch, removeSeat } from "./rules/index";
import { assignLook, viela } from "./server";

interface Client { socket: Socket; state: RoomView | null; token: string; events: string[] }
const runtimes: Runtime[] = [];
const clients: Client[] = [];
const paths: string[] = [];
let offset = 0;
function clock(): number { return Date.now() + offset; }
async function waitFor(predicate: () => boolean): Promise<void> {
	const deadline = Date.now() + 4000;
	while (!predicate()) {
		if (Date.now() > deadline) { throw new Error("Timed out waiting for server state"); }
		await new Promise(function (done) { setTimeout(done, 10); });
	}
}
async function start(path = ":memory:", options: RuntimeOptions = {}): Promise<{ runtime: Runtime; url: string }> {
	const runtime = await createRuntime(path, [viela], { countdownMs: 50, now: clock, testHooks: true, ...options }); runtimes.push(runtime);
	const url = await runtime.app.listen({ port: 0, host: "127.0.0.1" });
	return { runtime, url };
}
async function createRoom(runtime: Runtime): Promise<string> {
	return (await runtime.app.inject({ method: "POST", url: "/api/rooms", payload: { gameId: viela.id } })).json<{ id: string }>().id;
}
async function tryConnect(url: string, roomId: string, name: string, token?: string): Promise<{ client: Client; reply: Reply }> {
	const socket = io(url, { transports: ["websocket"], reconnection: false });
	const client: Client = { socket, state: null, token: "", events: [] }; clients.push(client);
	socket.on("state", function (state: RoomView) { client.state = state; });
	socket.on("replaced", function () { client.events.push("replaced"); });
	socket.on("lobby-closed", function () { client.events.push("lobby-closed"); });
	await new Promise<void>(function (done) { socket.on("connect", done); });
	const reply = await socket.emitWithAck("join", { roomId, name, token }) as Reply;
	if (reply.ok) { client.token = reply.token!; await waitFor(() => client.state !== null); }
	return { client, reply };
}
async function connect(url: string, roomId: string, name: string, token?: string): Promise<Client> {
	const { client, reply } = await tryConnect(url, roomId, name, token);
	expect(reply).toMatchObject({ ok: true });
	return client;
}
async function act(client: Client, action: RoomAction, id = randomUUID()): Promise<Reply> {
	const revision = client.state!.revision;
	const reply = await client.socket.emitWithAck("command", { id, revision, action }) as Reply;
	if (reply.ok) { await waitFor(() => client.state!.revision > revision || client.events.includes("lobby-closed")); }
	return reply;
}
function lookOf(client: Client, memberId: string): PlayerLook { return client.state!.lobby.looks[memberId]!; }
async function synced(group: Client[]): Promise<void> {
	await waitFor(() => group.every(c => c.state !== null && c.state.revision === group[0]!.state!.revision));
}
async function forceDice(runtime: Runtime, roomId: string, dice: number[]): Promise<void> {
	const response = await runtime.app.inject({ method: "POST", url: "/api/test/dice", payload: { roomId, dice } });
	expect(response.statusCode).toBe(200);
}
async function startGame(group: Client[]): Promise<void> {
	for (const client of group) { await synced(group); expect(await act(client, { kind: "ready", ready: true })).toMatchObject({ ok: true }); }
	await waitFor(() => group.every(c => c.state!.match !== null));
}
function activeClient(group: Client[]): Client {
	const game = group[0]!.state!.match!;
	const personId = game.seats.find(seat => seat.id === game.turn.seatId)!.personId;
	return group.find(c => c.state!.me === personId)!;
}
afterEach(async function () {
	offset = 0;
	for (const client of clients.splice(0)) { client.socket.disconnect(); }
	for (const runtime of runtimes.splice(0)) { await runtime.close(); }
	for (const path of paths.splice(0)) { rmSync(path, { recursive: true, force: true }); }
});

describe("rooms", function () {
	it("creates beer-themed three-word codes and resolves collisions", async function () {
		const { runtime } = await start(":memory:", { random: () => 0 });
		const first = await createRoom(runtime);
		const second = await createRoom(runtime);
		expect(first).toBe("kuohuva-kulmakapakan-tuoppi");
		expect(second).toBe("kuohuva-kulmakapakan-alunen");
	});
	it("lists open rooms until the host makes the lobby private", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "Reiska");
		const guest = await connect(url, roomId, "Kaveri");
		await synced([host, guest]);
		expect((await runtime.app.inject({ method: "GET", url: "/api/rooms/open" })).json()).toEqual([{ id: roomId, gameId: viela.id, hostName: "Reiska", seatedCount: 2, spectatorCount: 0, playing: false }]);
		expect((await act(guest, { kind: "set-open", open: false })).ok).toBe(false);
		expect((await act(host, { kind: "set-open", open: false })).ok).toBe(true);
		expect((await runtime.app.inject({ method: "GET", url: "/api/rooms/open" })).json()).toEqual([]);
		expect((await tryConnect(url, roomId, "Linkillä")).reply.ok).toBe(true);
	});
	it("rejects joining an unknown room", async function () {
		const { url } = await start();
		const { reply } = await tryConnect(url, "ei-ole-olemassa", "Reiska");
		expect(reply).toEqual({ ok: false, error: "Pöytää ei löytynyt. Tarkista kutsulinkki." });
	});
	it("seats up to six and makes the seventh a spectator", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const group: Client[] = [];
		for (let index = 0; index < 7; index++) { group.push(await connect(url, roomId, `P${index}`)); }
		await synced(group);
		const members = group[0]!.state!.members;
		expect(members.filter(m => m.seated)).toHaveLength(6);
		expect(members.at(-1)!.seated).toBe(false);
		const seatedLooks = members.filter(m => m.seated).map(m => lookOf(group[0]!, m.id));
		expect(new Set(seatedLooks.map(look => look.colour)).size).toBe(6);
		expect(new Set(seatedLooks.map(look => look.gentleman)).size).toBe(6);
	});
	it("lets a spectator sit with a free look and a seated person stand", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const group: Client[] = [];
		for (let index = 0; index < 7; index++) { group.push(await connect(url, roomId, `P${index}`)); }
		await synced(group);
		expect((await act(group[0]!, { kind: "stand" })).ok).toBe(true);
		await synced(group);
		expect((await act(group[6]!, { kind: "sit" })).ok).toBe(true);
		await synced(group);
		const seated = group[0]!.state!.members.filter(m => m.seated);
		expect(seated.map(m => m.name)).toEqual(["P1", "P2", "P3", "P4", "P5", "P6"]);
		expect(new Set(seated.map(m => lookOf(group[0]!, m.id).gentleman)).size).toBe(6);
		expect(new Set(seated.map(m => lookOf(group[0]!, m.id).colour)).size).toBe(6);
	});
	it("starts after the countdown and cancels it on unready", async function () {
		const { runtime, url } = await start(":memory:", { countdownMs: 60000 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const guest = await connect(url, roomId, "B");
		const watcher = await connect(url, roomId, "C");
		await synced([host, guest, watcher]);
		expect((await act(watcher, { kind: "stand" })).ok).toBe(true);
		await synced([host, guest, watcher]); expect((await act(host, { kind: "ready", ready: true })).ok).toBe(true);
		await synced([host, guest, watcher]); expect((await act(guest, { kind: "ready", ready: true })).ok).toBe(true);
		await waitFor(() => host.state!.countdownAt !== null);
		watcher.socket.disconnect();
		await waitFor(() => host.state!.members.find(m => m.name === "C")!.online === false);
		expect(host.state!.countdownAt).not.toBeNull();
		await act(guest, { kind: "ready", ready: false });
		expect(guest.state!.countdownAt).toBeNull();
		await act(guest, { kind: "ready", ready: true });
		await waitFor(() => host.state!.countdownAt !== null);
		offset = 61000;
		await waitFor(() => host.state!.match !== null);
		expect(host.state!.match!.seats.map(s => s.name)).toEqual(["A", "B"]);
		expect(host.state!.notice).toBe("Kippis! Ilta alkaa.");
	});
	it("puts late arrivals in as spectators and rejects their game commands", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const late = await connect(url, roomId, "Myöhäinen");
		expect(late.state!.members.find(m => m.name === "Myöhäinen")!.seated).toBe(false);
		expect(late.state!.match!.pubs[7]).toEqual({ coasters: {}, regularOf: null });
		expect(await act(late, { kind: "game", action: { type: "roll" } })).toEqual({ ok: false, error: "Katsoja ei voi pelata." });
	});
	it("passes host on leave, rejects self-removal and deletes the room when the last member leaves", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "Host");
		const guest = await connect(url, roomId, "Guest");
		await synced([host, guest]);
		expect((await act(host, { kind: "remove", seatId: host.state!.me })).ok).toBe(false);
		expect((await act(host, { kind: "leave-table" })).ok).toBe(true);
		await waitFor(() => guest.state!.hostId === guest.state!.me);
		expect((await act(guest, { kind: "leave-table" })).ok).toBe(true);
		expect((await runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` })).statusCode).toBe(404);
	});
	it("plays a two-socket game to a win, then rematches and returns to the lobby", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const winner = activeClient([a, b]);
		const other = winner === a ? b : a;
		expect((await act(other, { kind: "game", action: { type: "roll" } }))).toEqual({ ok: false, error: "Ei ole sinun vuorosi." });
		// Tops pub 2 (3 rounds), pub 3 (5 rounds) and pub 12 (3 rounds) in one turn.
		const script: [number[], number[]][] = [[[1, 1, 1, 1], [2, 2]], [[1, 1, 1, 2], [2, 3]], [[1, 2, 1, 2], [3, 3]], [[1, 2, 1, 2], [3, 3]], [[6, 6, 6, 6], [12, 12]], [[6, 6, 6, 6], [12]]];
		for (const [dice, pubs] of script) {
			await forceDice(runtime, roomId, dice);
			expect(await act(winner, { kind: "game", action: { type: "roll" } })).toEqual({ ok: true });
			const option = winner.state!.match!.turn.options.findIndex(candidate => candidate.pubs.join() === pubs.join());
			expect(option, JSON.stringify(winner.state!.match!.turn.options)).toBeGreaterThanOrEqual(0);
			expect(await act(winner, { kind: "game", action: { type: "choose", option } })).toEqual({ ok: true });
		}
		// The choice that tops the third pub wins at once; there is no taxi left to take.
		expect(await act(winner, { kind: "game", action: { type: "taxi" } })).toEqual({ ok: false, error: "Peli ei ole käynnissä." });
		await synced([a, b]);
		expect(a.state!.match!.endReason).toBe("won");
		expect(a.state!.notice).toBe(`${winner.state!.members.find(m => m.id === winner.state!.me)!.name} on Kapakkakuningas!`);
		const host = a.state!.hostId === a.state!.me ? a : b;
		const guest = host === a ? b : a;
		expect((await act(guest, { kind: "lobby" })).ok).toBe(false);
		expect((await act(host, { kind: "rematch" })).ok).toBe(true);
		await synced([a, b]);
		expect(a.state!.match!.endReason).toBeNull();
		expect(a.state!.match!.log).toEqual([]);
		expect((await act(host, { kind: "end" })).ok).toBe(true);
		await synced([a, b]);
		expect(a.state!.match!.endReason).toBe("ended-by-host");
		expect((await act(host, { kind: "lobby" })).ok).toBe(true);
		await synced([a, b]);
		expect(a.state!.match).toBeNull();
		expect(a.state!.members.every(m => !m.ready)).toBe(true);
	});
	it("cancels the countdown when a seated person stands and clears their readiness", async function () {
		const { runtime, url } = await start(":memory:", { countdownMs: 60000 });
		const roomId = await createRoom(runtime);
		const group = [await connect(url, roomId, "A"), await connect(url, roomId, "B"), await connect(url, roomId, "C")];
		for (const client of group) { await synced(group); expect((await act(client, { kind: "ready", ready: true })).ok).toBe(true); }
		await waitFor(() => group[0]!.state!.countdownAt !== null);
		await synced(group);
		expect((await act(group[2]!, { kind: "stand" })).ok).toBe(true);
		await synced(group);
		const standing = group[0]!.state!.members.find(m => m.name === "C")!;
		expect(standing.seated).toBe(false);
		expect(standing.ready).toBe(false);
		expect(group[0]!.state!.countdownAt).toBeNull();
		offset = 61000;
		await new Promise(function (done) { setTimeout(done, 400); });
		expect(group[0]!.state!.match).toBeNull();
	});
	it("lets the host remove another lobby member and closes their connection", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "Host");
		const guest = await connect(url, roomId, "Guest");
		await synced([host, guest]);
		expect((await act(host, { kind: "remove", seatId: guest.state!.me })).ok).toBe(true);
		await waitFor(() => guest.events.includes("lobby-closed") && guest.socket.disconnected);
		expect(host.state!.members.map(m => m.name)).toEqual(["Host"]);
	});
	it("shows spectators and waiting seats the active player's dice and options", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const watcher = await connect(url, roomId, "Katsoja");
		await synced([a, b, watcher]);
		const active = activeClient([a, b]);
		await forceDice(runtime, roomId, [3, 4, 1, 5]);
		expect(await act(active, { kind: "game", action: { type: "roll" } })).toEqual({ ok: true });
		await synced([a, b, watcher]);
		expect(watcher.state!.match!.turn.options.length).toBeGreaterThan(0);
		for (const client of [a, b, watcher]) { expect(client.state!.match!.turn).toEqual(active.state!.match!.turn); }
	});
	it("seats a newcomer who joins on the end screen and keeps every look through the rematch", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const host = a.state!.hostId === a.state!.me ? a : b;
		expect((await act(host, { kind: "end" })).ok).toBe(true);
		const late = await connect(url, roomId, "Myöhäinen");
		await synced([a, b, late]);
		expect(late.state!.members.find(m => m.name === "Myöhäinen")!.seated).toBe(true);
		const looks = Object.fromEntries(a.state!.members.map(m => [m.name, lookOf(a, m.id)]));
		expect((await act(host, { kind: "rematch" })).ok).toBe(true);
		await synced([a, b, late]);
		expect(a.state!.match!.seats.map(seat => seat.name)).toEqual(["A", "B", "Myöhäinen"]);
		expect(a.state!.match!.endReason).toBeNull();
		expect(Object.values(a.state!.match!.pubs).every(pub => Object.keys(pub.coasters).length === 0 && pub.regularOf === null)).toBe(true);
		expect(Object.fromEntries(a.state!.members.map(m => [m.name, lookOf(a, m.id)]))).toEqual(looks);
	});
});

describe("player identity", function () {
	it("resumes by token, rejects duplicate online names and reclaims by name", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const reiska = await connect(url, roomId, "Reiska");
		const other = await connect(url, roomId, "Muu");
		await synced([reiska, other]);
		expect((await tryConnect(url, roomId, "reiska")).reply).toEqual({ ok: false, error: "Nimi on jo käytössä." });
		const me = reiska.state!.me;
		const look = lookOf(reiska, me);
		const refreshed = await connect(url, roomId, "Reiska", reiska.token);
		expect(refreshed.state!.me).toBe(me);
		expect(refreshed.state!.hostId).toBe(me);
		await waitFor(() => reiska.events.includes("replaced"));
		expect(await act(reiska, { kind: "ready", ready: true })).toEqual({ ok: false, error: "Paikkasi on käytössä toisella laitteella." });
		refreshed.socket.disconnect();
		await waitFor(() => other.state!.members.find(m => m.id === me)!.online === false);
		const phone = await connect(url, roomId, " reiska ");
		expect(phone.state!.me).toBe(me);
		expect(lookOf(phone, me)).toEqual(look);
		expect(phone.state!.notice).toBe("Reiska palasi pöytään.");
	});
	it("reserves a lobby portrait for one player and releases it when they leave their seat", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const first = await connect(url, roomId, "Aino");
		const second = await connect(url, roomId, "Pekka");
		await synced([first, second]);

		const avatar = 7;
		for (const player of [first, second]) { expect(player.state!.lobby.avatarChoices).toContain(avatar); }
		const replies = await Promise.all([first, second].map(player => act(player, { kind: "choice", choice: { kind: "set-avatar", gentleman: avatar } })));
		expect(replies.filter(reply => reply.ok)).toHaveLength(1);
		const winner = replies[0]!.ok ? first : second;
		const other = winner === first ? second : first;
		await synced([winner, other]);
		const winnerId = winner.state!.me;
		const look = lookOf(winner, winnerId);
		expect(look.gentleman).toBe(avatar);
		expect(other.state!.lobby.avatarChoices).not.toContain(avatar);
		expect(await act(other, { kind: "choice", choice: { kind: "set-avatar", gentleman: avatar } })).toEqual({ ok: false, error: "Toinen pelaaja valitsi jo tämän hahmon." });

		const name = winner.state!.members.find(member => member.id === winnerId)!.name;
		const rejoined = await connect(url, roomId, name, winner.token);
		expect(lookOf(rejoined, winnerId)).toEqual(look);
		await synced([rejoined, other]);
		expect((await act(rejoined, { kind: "stand" })).ok).toBe(true);
		await synced([rejoined, other]);
		expect(rejoined.state!.lobby.avatarChoices).toEqual([]);
		expect(other.state!.lobby.avatarChoices).toContain(avatar);
		expect((await act(other, { kind: "choice", choice: { kind: "set-avatar", gentleman: avatar } })).ok).toBe(true);
		await synced([rejoined, other]);
		expect((await act(rejoined, { kind: "choice", choice: { kind: "set-avatar", gentleman: 6 } })).ok).toBe(false);
	});
	it("lets seated players pick a drink in the lobby, shared or not, and keeps it", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const first = await connect(url, roomId, "Aino");
		const second = await connect(url, roomId, "Pekka");
		await synced([first, second]);
		function drinkOf(client: Client, of: Client): string | undefined { return lookOf(client, of.state!.me).drink; }
		expect(drinkOf(second, first)).toBe("lager");
		expect(await act(first, { kind: "choice", choice: { kind: "set-drink", drink: "siideri" } })).toEqual({ ok: true });
		await synced([first, second]);
		expect(await act(second, { kind: "choice", choice: { kind: "set-drink", drink: "siideri" } })).toEqual({ ok: true });
		await synced([first, second]);
		expect(drinkOf(second, first)).toBe("siideri");
		expect(drinkOf(first, second)).toBe("siideri");
		expect((await act(first, { kind: "choice", choice: { kind: "set-drink", drink: "olut" as "lager" } })).ok).toBe(false);

		const rejoined = await connect(url, roomId, "Aino", first.token);
		expect(drinkOf(rejoined, rejoined)).toBe("siideri");
		await synced([rejoined, second]);
		expect((await act(rejoined, { kind: "stand" })).ok).toBe(true);
		await synced([rejoined, second]);
		expect(await act(rejoined, { kind: "choice", choice: { kind: "set-drink", drink: "stout" } })).toEqual({ ok: false, error: "Valitse juoma istumalla pöytään aulassa." });
		await synced([rejoined, second]);
		expect((await act(rejoined, { kind: "sit" })).ok).toBe(true);
		await synced([rejoined, second]);
		await startGame([rejoined, second]);
		expect(await act(second, { kind: "choice", choice: { kind: "set-drink", drink: "stout" } })).toEqual({ ok: false, error: "Valitse juoma istumalla pöytään aulassa." });
		expect(drinkOf(rejoined, second)).toBe("siideri");
	});
	it("pours lager for a player stored before drinks existed", async function () {
		const directory = mkdtempSync(join(tmpdir(), "viela-drink-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start(path);
		const roomId = await createRoom(first.runtime);
		const a = await connect(first.url, roomId, "A");
		const b = await connect(first.url, roomId, "B");
		await synced([a, b]);
		expect(await act(a, { kind: "choice", choice: { kind: "set-drink", drink: "tumma" } })).toEqual({ ok: true });
		await synced([a, b]);
		await startGame([a, b]);
		// A room in play outlives its sockets, so it is still stored after the restart.
		for (const client of clients.splice(0)) { client.socket.disconnect(); }
		await runtimes.splice(0)[0]!.close();
		// Strip the drink from the stored room, as a room saved by the earlier version would be.
		const db = new Database(path);
		const row = db.prepare("SELECT state FROM rooms WHERE id=?").get(roomId) as { state: string };
		const state = JSON.parse(row.state) as { lobbies: { viela: { looks: Record<string, { drink?: string }> } } };
		for (const look of Object.values(state.lobbies.viela.looks)) { delete look.drink; }
		db.prepare("UPDATE rooms SET state=? WHERE id=?").run(JSON.stringify(state), roomId);
		db.close();
		const second = await start(path);
		const again = await connect(second.url, roomId, "A", a.token);
		expect(lookOf(again, again.state!.me).drink).toBe("lager");
	});
	it("assigns looks that seated players do not share", function () {
		const seated = [{ colour: 0, gentleman: 0 }, { colour: 1, gentleman: 1 }];
		const look = assignLook(seated, seated);
		expect(look.colour).not.toBe(0); expect(look.colour).not.toBe(1);
		expect(look.gentleman).not.toBe(0); expect(look.gentleman).not.toBe(1);
	});
	it("reclaims a seat and its coasters from another device during a match", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const active = activeClient([a, b]);
		const other = active === a ? b : a;
		const me = active.state!.me;
		const name = active.state!.members.find(m => m.id === me)!.name;
		await forceDice(runtime, roomId, [1, 2, 3, 4]);
		await act(active, { kind: "game", action: { type: "roll" } });
		await act(active, { kind: "game", action: { type: "choose", option: 0 } });
		await act(active, { kind: "game", action: { type: "taxi" } });
		await synced([a, b]);
		const seat = active.state!.match!.seats.find(s => s.personId === me)!;
		const coasters = (view: RoomView): number => Object.values(view.match!.pubs).filter(pub => pub.coasters[seat.id] !== undefined).length;
		expect(coasters(active.state!)).toBeGreaterThan(0);
		const before = coasters(active.state!);
		active.socket.disconnect();
		await waitFor(() => other.state!.members.find(m => m.id === me)!.online === false);
		const phone = await connect(url, roomId, name.toLowerCase());
		expect(phone.state!.me).toBe(me);
		expect(phone.state!.match!.seats.find(s => s.personId === me)!.id).toBe(seat.id);
		expect(coasters(phone.state!)).toBe(before);
	});
});

describe("departures", function () {
	it("lets the host skip an idle online player only after 60 seconds", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const host = a.state!.hostId === a.state!.me ? a : b;
		const activeSeatBefore = a.state!.match!.turn.seatId;
		offset = 30000;
		expect((await act(host, { kind: "skip-turn" })).ok).toBe(false);
		offset = 61000;
		expect((await act(host, { kind: "skip-turn" })).ok).toBe(true);
		await synced([a, b]);
		expect(a.state!.match!.turn.seatId).not.toBe(activeSeatBefore);
		expect(a.state!.match!.log.at(-1)!.end).toBe("skipped");
	});
	it("lets the host skip an offline player's turn at once", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		if (activeClient([a, b]) === a) {
			await forceDice(runtime, roomId, [1, 2, 3, 4]);
			await act(a, { kind: "game", action: { type: "roll" } });
			await act(a, { kind: "game", action: { type: "choose", option: 0 } });
			await act(a, { kind: "game", action: { type: "taxi" } });
			await synced([a, b]);
		}
		b.socket.disconnect();
		await waitFor(() => a.state!.members.find(m => m.name === "B")!.online === false);
		expect(a.state!.match!.turn.seatId).toBe("s1");
		expect((await act(a, { kind: "skip-turn" })).ok).toBe(true);
		expect(a.state!.match!.turn.seatId).toBe("s0");
	});
	it("removes only offline seats, makes them spectators and ends below two players", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		const c = await connect(url, roomId, "C");
		await startGame([a, b, c]);
		expect((await act(a, { kind: "remove", seatId: "s2" })).ok).toBe(false);
		c.socket.disconnect();
		await waitFor(() => a.state!.members.find(m => m.name === "C")!.online === false);
		expect((await act(b, { kind: "remove", seatId: "s2" })).ok).toBe(false);
		expect((await act(a, { kind: "remove", seatId: "s2" })).ok).toBe(true);
		expect(a.state!.match!.seats[2]!.removed).toBe(true);
		expect(a.state!.match!.endReason).toBeNull();
		const back = await connect(url, roomId, " c ");
		expect(back.state!.me).toBe(c.state!.me);
		expect(back.token).not.toBe(c.token);
		expect(back.state!.members.find(m => m.id === back.state!.me)).toMatchObject({ name: "C", online: true, seated: false });
		expect(back.state!.match!.seats[2]).toMatchObject({ id: "s2", personId: c.state!.me, removed: true });
		expect(await act(back, { kind: "game", action: { type: "roll" } })).toEqual({ ok: false, error: "Katsoja ei voi pelata." });
		b.socket.disconnect();
		await waitFor(() => a.state!.members.find(m => m.name === "B")!.online === false);
		expect((await act(a, { kind: "remove", seatId: "s1" })).ok).toBe(true);
		expect(a.state!.match!.endReason).toBe("too-few-players");
	});
	it("keeps the dice, options and pints when the active player disconnects after rolling", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const active = activeClient([a, b]);
		const other = active === a ? b : a;
		await forceDice(runtime, roomId, [2, 3, 4, 5]);
		await act(active, { kind: "game", action: { type: "roll" } });
		await act(active, { kind: "game", action: { type: "choose", option: 0 } });
		await forceDice(runtime, roomId, [2, 3, 4, 5]);
		await act(active, { kind: "game", action: { type: "roll" } });
		const before = active.state!.match!.turn;
		expect(before.phase).toBe("choose");
		active.socket.disconnect();
		await waitFor(() => other.state!.members.find(m => m.id === active.state!.me)!.online === false);
		expect(other.state!.match!.turn).toEqual(before);
	});
	it("clears a disconnected lobby member's readiness but keeps their seat", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await synced([a, b]);
		expect((await act(b, { kind: "ready", ready: true })).ok).toBe(true);
		await synced([a, b]);
		b.socket.disconnect();
		await waitFor(() => a.state!.members.find(m => m.name === "B")!.online === false);
		expect(a.state!.members.find(m => m.name === "B")).toMatchObject({ seated: true, ready: false });
	});
});

describe("persistence", function () {
	it("applies a duplicate command once and rejects stale revisions", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const active = activeClient([a, b]);
		const id = randomUUID();
		const revision = active.state!.revision;
		const first = await active.socket.emitWithAck("command", { id, revision, action: { kind: "game", action: { type: "roll" } } }) as Reply;
		const second = await active.socket.emitWithAck("command", { id, revision, action: { kind: "game", action: { type: "roll" } } }) as Reply;
		expect(first).toEqual({ ok: true }); expect(second).toEqual({ ok: true });
		await waitFor(() => active.state!.revision > revision);
		expect(active.state!.match!.turn.rolls).toHaveLength(1);
		let states = 0;
		active.socket.on("state", function () { states++; });
		const stale = await active.socket.emitWithAck("command", { id: randomUUID(), revision, action: { kind: "game", action: { type: "choose", option: 0 } } }) as Reply;
		expect(stale).toEqual({ ok: false, error: "Tilanne muuttui. Tarkista valinta ja yritä uudelleen." });
		await waitFor(() => states > 0);
		expect(active.state!.revision).toBeGreaterThan(revision);
	});
	it("accepts a ready, portrait or drink sent from a state another player just changed", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await synced([a, b]);
		const stale = b.state!.revision;
		expect(await act(a, { kind: "ready", ready: true })).toEqual({ ok: true });
		const own = lookOf(b, b.state!.me).gentleman;
		const free = b.state!.lobby.avatarChoices.find(choice => choice !== own)!;
		for (const action of [{ kind: "choice", choice: { kind: "set-drink", drink: "stout" } }, { kind: "choice", choice: { kind: "set-avatar", gentleman: free } }, { kind: "ready", ready: true }] as const) {
			expect(await b.socket.emitWithAck("command", { id: randomUUID(), revision: stale, action }) as Reply).toEqual({ ok: true });
		}
		await waitFor(() => a.state!.members.find(m => m.name === "B")!.ready);
		expect(lookOf(a, b.state!.me)).toMatchObject({ gentleman: free, drink: "stout" });
		expect(a.state!.countdownAt).not.toBeNull();
	});
	it("restores the same dice and options after a restart", async function () {
		const directory = mkdtempSync(join(tmpdir(), "viela-restart-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start(path);
		const roomId = await createRoom(first.runtime);
		const a = await connect(first.url, roomId, "A");
		const b = await connect(first.url, roomId, "B");
		await startGame([a, b]);
		const active = activeClient([a, b]);
		const name = active.state!.members.find(m => m.id === active.state!.me)!.name;
		await forceDice(first.runtime, roomId, [2, 3, 4, 5]);
		await act(active, { kind: "game", action: { type: "roll" } });
		const before = active.state!.match!;
		for (const client of clients.splice(0)) { client.socket.disconnect(); }
		await runtimes.splice(0)[0]!.close();
		const second = await start(path);
		const again = await connect(second.url, roomId, name);
		expect(again.state!.match!.turn).toEqual(before.turn);
		expect(again.state!.countdownAt).toBeNull();
		expect(await act(again, { kind: "game", action: { type: "choose", option: 0 } })).toEqual({ ok: true });
	});
	it("deletes an inactive room after 30 minutes", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		await connect(url, roomId, "B");
		await startGame([a, clients.at(-1)!]);
		offset = 31 * 60 * 1000;
		await waitFor(() => a.events.includes("lobby-closed"));
		expect((await runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` })).statusCode).toBe(404);
	});
	it("answers unknown API routes and missing game files with 404 and other paths with the web app", async function () {
		const webRoot = mkdtempSync(join(tmpdir(), "viela-web-")); paths.push(webRoot);
		writeFileSync(join(webRoot, "index.html"), "<!doctype html><title>Vielä yhdet</title>");
		const { runtime } = await start(":memory:", { webRoot });
		const api = await runtime.app.inject({ method: "POST", url: "/api/ei-ole" });
		expect(api.statusCode).toBe(404);
		expect(api.json()).toEqual({ error: "Osoitetta ei löytynyt." });
		expect((await runtime.app.inject({ method: "GET", url: "/games/viela/art/ei-ole.webp" })).statusCode).toBe(404);
		const page = await runtime.app.inject({ method: "GET", url: "/r/kuohuva-kulmakapakan-tuoppi" });
		expect(page.statusCode).toBe(200);
		expect(page.body).toContain("<title>Vielä yhdet</title>");
	});
	it("refuses the test dice hook in production", async function () {
		const previous = process.env.NODE_ENV;
		process.env.NODE_ENV = "production";
		try {
			const { runtime } = await start();
			const roomId = await createRoom(runtime);
			expect((await runtime.app.inject({ method: "POST", url: "/api/test/dice", payload: { roomId, dice: [1, 1, 1, 1] } })).statusCode).toBe(404);
		}
		finally { process.env.NODE_ENV = previous; }
	});
	it("neither acknowledges nor broadcasts a command or join whose commit fails", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const a = await connect(url, roomId, "A");
		const b = await connect(url, roomId, "B");
		await startGame([a, b]);
		const active = activeClient([a, b]);
		const other = active === a ? b : a;
		const revision = other.state!.revision;
		function fail(): never { throw new Error("disk full"); }
		const save = vi.spyOn(runtime.store, "save").mockImplementationOnce(fail);
		try {
			expect(await act(active, { kind: "game", action: { type: "roll" } })).toEqual({ ok: false, error: "Pyyntö epäonnistui. Tarkista tiedot ja yritä uudelleen." });
			await new Promise(function (done) { setTimeout(done, 100); });
			expect(other.state!.revision).toBe(revision);
			expect(other.state!.match!.turn.rolls).toHaveLength(0);
			expect(await act(active, { kind: "game", action: { type: "roll" } })).toEqual({ ok: true });
			// A failed join commit leaves the first device in control.
			const name = active.state!.members.find(m => m.id === active.state!.me)!.name;
			save.mockImplementationOnce(fail);
			expect((await tryConnect(url, roomId, name, active.token)).reply.ok).toBe(false);
			expect(active.events).not.toContain("replaced");
			expect(await act(active, { kind: "game", action: { type: "choose", option: 0 } })).toEqual({ ok: true });
		}
		finally { save.mockRestore(); }
	});
});

describe("game modes", function () {
	it("lets only the host change the mode in the lobby, and the change clears readiness", async function () {
		const { runtime, url } = await start(":memory:", { countdownMs: 60000 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const guest = await connect(url, roomId, "B");
		await synced([host, guest]);
		expect(host.state!.lobby.mode).toBe("classic");
		for (const client of [host, guest]) { await synced([host, guest]); await act(client, { kind: "ready", ready: true }); }
		await waitFor(() => host.state!.countdownAt !== null);
		await synced([host, guest]);
		expect(await act(guest, { kind: "choice", choice: { kind: "set-mode", mode: "speed" } })).toEqual({ ok: false, error: "Vain isäntä voi valita pelimuodon." });
		expect(await act(host, { kind: "choice", choice: { kind: "set-mode", mode: "speed" } })).toEqual({ ok: true });
		await synced([host, guest]);
		expect(guest.state).toMatchObject({ lobby: { mode: "speed" }, countdownAt: null });
		expect(guest.state!.members.every(member => !member.ready)).toBe(true);
	});
	it("refuses a ready sent for the mode the host has just changed", async function () {
		const { runtime, url } = await start(":memory:", { countdownMs: 60000 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const guest = await connect(url, roomId, "B");
		await synced([host, guest]);
		expect(await act(host, { kind: "choice", choice: { kind: "set-mode", mode: "blocking" } })).toEqual({ ok: true });
		// The guest's tap left while their screen still showed Perinteinen.
		expect(await act(guest, { kind: "ready", ready: true, key: "viela:classic" })).toEqual({ ok: false, error: "Isäntä vaihtoi juuri pelimuodon. Katso uusi muoto ja ilmoittaudu uudelleen." });
		await synced([host, guest]);
		expect(await act(guest, { kind: "ready", ready: true, key: "viela:blocking" })).toEqual({ ok: true });
	});
	it("plays the chosen mode, keeps it through a rematch and refuses a change during the night", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const guest = await connect(url, roomId, "B");
		await synced([host, guest]);
		await act(host, { kind: "choice", choice: { kind: "set-mode", mode: "blocking" } });
		await startGame([host, guest]);
		expect(host.state!.match!.mode).toBe("blocking");
		expect(await act(host, { kind: "choice", choice: { kind: "set-mode", mode: "classic" } })).toEqual({ ok: false, error: "Pelimuodon voi vaihtaa vain aulassa." });
		await act(host, { kind: "end" });
		// The end screen still holds the match: the mode changes only back in the lobby.
		expect(await act(host, { kind: "choice", choice: { kind: "set-mode", mode: "speed" } })).toEqual({ ok: false, error: "Pelimuodon voi vaihtaa vain aulassa." });
		await act(host, { kind: "rematch" });
		await synced([host, guest]);
		expect(guest.state!.match).toMatchObject({ mode: "blocking", endReason: null });
	});
	it("plays classic for a room and match saved before modes existed", async function () {
		const directory = mkdtempSync(join(tmpdir(), "viela-mode-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start(path);
		const roomId = await createRoom(first.runtime);
		const a = await connect(first.url, roomId, "A");
		const b = await connect(first.url, roomId, "B");
		await synced([a, b]);
		await act(a, { kind: "choice", choice: { kind: "set-mode", mode: "speed" } });
		await startGame([a, b]);
		for (const client of clients.splice(0)) { client.socket.disconnect(); }
		await runtimes.splice(0)[0]!.close();
		const db = new Database(path);
		const row = db.prepare("SELECT state FROM rooms WHERE id=?").get(roomId) as { state: string };
		const state = JSON.parse(row.state) as { lobbies: { viela: { mode?: string } }; match: { mode?: string } };
		delete state.lobbies.viela.mode; delete state.match.mode;
		db.prepare("UPDATE rooms SET state=? WHERE id=?").run(JSON.stringify(state), roomId);
		db.close();
		const second = await start(path);
		const again = await connect(second.url, roomId, "A", a.token);
		expect(again.state!.lobby.mode).toBe("classic");
		expect(again.state!.match!.mode).toBeUndefined();
	});
	it("restores a room saved before rooms recorded their game, with its match, mode, background and looks", async function () {
		const directory = mkdtempSync(join(tmpdir(), "viela-old-")); paths.push(directory);
		const path = join(directory, "db.sqlite");
		const first = await start(path);
		const roomId = await createRoom(first.runtime);
		const a = await connect(first.url, roomId, "A");
		const b = await connect(first.url, roomId, "B");
		await synced([a, b]);
		await act(a, { kind: "choice", choice: { kind: "set-mode", mode: "speed" } });
		await synced([a, b]);
		await act(a, { kind: "choice", choice: { kind: "set-background", batSignal: true } });
		await synced([a, b]);
		await act(b, { kind: "choice", choice: { kind: "set-drink", drink: "stout" } });
		await startGame([a, b]);
		const before = a.state!;
		for (const client of clients.splice(0)) { client.socket.disconnect(); }
		await runtimes.splice(0)[0]!.close();
		// Write the room back in the form the last release before Takahuone stored it.
		const db = new Database(path);
		const row = db.prepare("SELECT state FROM rooms WHERE id=?").get(roomId) as { state: string };
		const { gameId, match, lobbies, members, ...rest } = JSON.parse(row.state) as { gameId: string; match: unknown; lobbies: { viela: { mode: string; batSignalBackground: boolean; looks: Record<string, PlayerLook> } }; members: { id: string }[] };
		expect(gameId).toBe("viela");
		const { looks, ...settings } = lobbies.viela;
		const old = { ...rest, ...settings, game: match, members: members.map(member => ({ ...member, look: looks[member.id] })) };
		db.prepare("UPDATE rooms SET state=? WHERE id=?").run(JSON.stringify(old), roomId);
		db.close();
		const second = await start(path);
		const again = await connect(second.url, roomId, "A", a.token);
		expect(again.state).toMatchObject({ gameId: "viela", hostId: before.hostId, match: before.match, lobby: { mode: "speed", batSignalBackground: true, looks: before.lobby.looks } });
	});
});

describe("personal match results", function () {
	const people = [{ id: "a", name: "A" }, { id: "b", name: "B" }];

	it("records the finishing player as the winner", function () {
		const match = createMatch("evening", people, () => 0, 0);
		expect(viela.matchResult!(match)).toBeNull();
		match.winnerSeatId = match.seats[0]!.id;
		match.endReason = "won";
		match.endedAt = 30;
		expect(viela.matchResult!(match)).toEqual({
			matchId: "evening",
			endedAt: 30,
			participants: [
				{ personId: "a", name: "A", outcome: "win" },
				{ personId: "b", name: "B", outcome: "loss" }
			]
		});
	});

	it("records removal and a match without a winner separately", function () {
		const match = createMatch("evening", people, () => 0, 0);
		const ended = removeSeat(match, match.seats[1]!.id, 30);
		expect(viela.matchResult!(ended)?.participants.map(player => player.outcome)).toEqual(["unfinished", "left"]);
	});
});

describe("an own coaster", function () {
	it("can be chosen at the table by someone who has one, and only then", function () {
		const lobby = viela.newLobby();
		viela.welcome(lobby, "aino", [], []);
		const seated = { personId: "aino", host: true, seated: ["aino"], playing: false, countdownAt: null };
		expect((viela.viewLobby(lobby, seated) as LobbyView).ownCoaster).toBeNull();
		expect(() => viela.choose(lobby, { kind: "use-coaster" }, seated, null)).toThrow("Lisää ensin oma lasinalunen profiiliisi.");
		const signedIn = { ...seated, coasterId: "c0a57e75-0000-4000-8000-000000000001" };
		expect((viela.viewLobby(lobby, signedIn) as LobbyView).ownCoaster).toBe(signedIn.coasterId);
		viela.choose(lobby, { kind: "use-coaster" }, signedIn, null);
		expect(lobby.looks.aino!.coasterId).toBe(signedIn.coasterId);
		viela.choose(lobby, { kind: "set-avatar", gentleman: 2 }, signedIn, null);
		expect(lobby.looks.aino!.coasterId).toBeUndefined();
		expect(() => viela.choose(lobby, { kind: "use-coaster" }, { ...signedIn, playing: true }, null)).toThrow();
	});
});
