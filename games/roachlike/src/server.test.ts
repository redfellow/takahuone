import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { io, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import type { Reply } from "@takahuone/kit/protocol";
import { createRuntime, type Runtime, type RuntimeOptions } from "@takahuone/kit/server";
import type { LobbyView, RoomAction, RoomView as View } from "./protocol";
import { applyAction, chooseComputerAction, createMatch, CREATURES, endMatch, replacePerson, type GameAction, type GameView } from "./rules/index";
import { roachlike } from "./server";

interface Packet { event: string; args: unknown[] }
interface Client { socket: Socket; states: View[]; packets: Packet[]; token: string }
const runtimes = new Set<Runtime>();
const sockets: Socket[] = [];
const directories: string[] = [];

function view(client: Client): View { return client.states.at(-1)!; }
function table(client: Client): GameView { return view(client).match!; }
function me(client: Client): string { return view(client).me; }
function seatId(client: Client): string { return table(client).seats.find(seat => seat.personId === me(client) && !seat.removed)!.id; }
function member(client: Client, personId: string): View["members"][number] | undefined {
	return view(client).members.find(candidate => candidate.id === personId);
}
async function until(predicate: () => boolean): Promise<void> {
	const deadline = Date.now() + 3000;
	while (!predicate()) {
		if (Date.now() >= deadline) { throw new Error("Timed out waiting for Roachlike room state"); }
		await delay(5);
	}
}
async function sync(group: readonly Client[]): Promise<void> {
	await until(() => group.every(client => view(client).revision === view(group[0]!).revision));
}
async function start(path = ":memory:", options: RuntimeOptions = {}): Promise<{ runtime: Runtime; url: string }> {
	const runtime = await createRuntime(path, [roachlike], { countdownMs: 0, random: () => 0, ...options });
	runtimes.add(runtime);
	return { runtime, url: await runtime.app.listen({ port: 0, host: "127.0.0.1" }) };
}
async function stop(runtime: Runtime): Promise<void> {
	runtimes.delete(runtime);
	await runtime.close();
}
function databasePath(): string {
	const directory = mkdtempSync(join(tmpdir(), "roachlike-kit-"));
	directories.push(directory);
	return join(directory, "rooms.sqlite");
}
async function createRoom(runtime: Runtime): Promise<string> {
	const response = await runtime.app.inject({ method: "POST", url: "/api/rooms", payload: { gameId: roachlike.id } });
	expect(response.statusCode).toBe(200);
	return response.json<{ id: string }>().id;
}
async function connect(url: string, roomId: string, name: string, token?: string): Promise<Client> {
	const socket = io(url, { transports: ["websocket"], reconnection: false });
	sockets.push(socket);
	const states: View[] = [];
	const packets: Packet[] = [];
	socket.onAny((event, ...args: unknown[]) => packets.push({ event, args }));
	socket.on("state", (state: View) => states.push(state));
	const reply = await socket.timeout(2000).emitWithAck("join", { roomId, name, token }) as Reply;
	packets.push({ event: "join acknowledgement", args: [reply] });
	if (!reply.ok || !reply.token) { throw new Error(`Roachlike join failed: ${JSON.stringify(reply)}`); }
	await until(() => states.length > 0);
	return { socket, states, packets, token: reply.token };
}
async function command(client: Client, action: RoomAction, revision = view(client).revision, id = randomUUID()): Promise<Reply> {
	const reply = await client.socket.timeout(2000).emitWithAck("command", { id, revision, action }) as Reply;
	client.packets.push({ event: "command acknowledgement", args: [reply] });
	return reply;
}
async function act(client: Client, action: RoomAction, revision = view(client).revision): Promise<Reply> {
	const reply = await command(client, action, revision);
	if (reply.ok) { await until(() => view(client).revision > revision); }
	return reply;
}
async function succeed(client: Client, action: RoomAction): Promise<void> {
	expect(await act(client, action)).toMatchObject({ ok: true });
}
async function deal(...group: Client[]): Promise<void> {
	for (const client of group) {
		await sync(group);
		await succeed(client, { kind: "ready", ready: true });
	}
	await until(() => group.every(client => view(client).match !== null));
}
async function seatedMatch(names: readonly string[], options?: RuntimeOptions): Promise<{ url: string; roomId: string; group: Client[] }> {
	const { runtime, url } = await start(":memory:", options);
	const roomId = await createRoom(runtime);
	const group: Client[] = [];
	for (const name of names) { group.push(await connect(url, roomId, name)); }
	await deal(...group);
	return { url, roomId, group };
}
async function disconnect(client: Client, observer: Client): Promise<void> {
	client.socket.disconnect();
	await until(() => member(observer, me(client))?.online === false);
}
function send(client: Client, targetId: string): RoomAction {
	const card = table(client).hand[0]!;
	return { kind: "game", action: { type: "send", cardId: card.id, targetId, creature: card.creature } };
}

afterEach(async function () {
	for (const socket of sockets.splice(0)) { socket.disconnect(); }
	for (const runtime of runtimes) { await stop(runtime); }
	for (const directory of directories.splice(0)) { rmSync(directory, { recursive: true, force: true }); }
});

describe("Roachlike seat replacement on the kit", function () {
	it("holds an under-capacity hand private while waiting, then transfers it only to the approved spectator", async function () {
		const { url, roomId, group: [host, voter, original] } = await seatedMatch(["A", "B", "C"]);
		const spectator = await connect(url, roomId, "Uusi");
		const originalSeat = seatId(original!);
		const originalHand = table(original!).hand;
		await disconnect(original!, host!);
		const before = table(host!);
		await succeed(host!, { kind: "remove", seatId: originalSeat });
		expect(view(host!).waitingSeatId).toBe(originalSeat);
		expect(table(host!)).toEqual(before);
		expect(await act(host!, send(host!, seatId(voter!)))).toMatchObject({ ok: false });
		await sync([host!, voter!, spectator]);
		await succeed(spectator, { kind: "request-seat", seatId: originalSeat });
		await sync([host!, voter!, spectator]);
		await succeed(host!, { kind: "vote", approve: true });
		await sync([host!, voter!, spectator]);
		expect(table(spectator).hand).toEqual([]);
		expect(view(spectator).vote?.approvals).toEqual([me(host!)]);
		const beforeTransfer = spectator.states.length;
		await succeed(voter!, { kind: "vote", approve: true });
		await sync([host!, voter!, spectator]);
		expect(view(spectator)).toMatchObject({ vote: null, waitingSeatId: null });
		expect(seatId(spectator)).toBe(originalSeat);
		expect(table(spectator).hand).toEqual(originalHand);
		const hiddenFrom = JSON.stringify([spectator.states.slice(0, beforeTransfer), host!.states, voter!.states]);
		for (const card of originalHand) { expect(hiddenFrom).not.toContain(JSON.stringify(card.id)); }
		await succeed(host!, send(host!, originalSeat));
	});

	it("hides an unresolved prediction when its author returns without a seat", async function () {
		const { url, roomId, group: [host, receiver, original] } = await seatedMatch(["A", "B", "C"]);
		const replacement = await connect(url, roomId, "Uusi");
		const people = [host!, receiver!, replacement];
		await sync([...people, original!]);
		const oldSeat = seatId(original!);
		await succeed(host!, send(host!, seatId(receiver!)));
		await sync([...people, original!]);
		const challengeId = table(original!).challenge!.id;
		await succeed(original!, { kind: "game", action: { type: "predict", challengeId, claimIndex: 0, believes: true } });
		expect(table(original!).challenge?.prediction).toBe(true);
		await disconnect(original!, replacement);
		await succeed(replacement, { kind: "request-seat", seatId: oldSeat });
		await sync(people);
		await succeed(host!, { kind: "vote", approve: true });
		await sync(people);
		await succeed(receiver!, { kind: "vote", approve: true });

		const returned = await connect(url, roomId, " c ");
		expect(me(returned)).toBe(me(original!));
		expect(member(returned, me(returned))?.seated).toBe(false);
		expect(table(returned).challenge).toMatchObject({ id: challengeId, prediction: null });
		await sync([...people, returned]);
		await succeed(receiver!, { kind: "game", action: { type: "answer", believes: true } });
		await sync([...people, returned]);
		expect(table(returned).scores.find(score => score.personId === me(returned))?.correct).toBe(1);
	});

	it("cancels the vote and unblocks play when the original player reconnects", async function () {
		const { url, roomId, group: [host, original] } = await seatedMatch(["A", "B"]);
		const spectator = await connect(url, roomId, "Katsoja");
		const originalSeat = seatId(original!);
		const originalHand = table(original!).hand;
		await disconnect(original!, host!);
		await succeed(host!, { kind: "remove", seatId: originalSeat });
		await sync([host!, spectator]);
		await succeed(spectator, { kind: "request-seat", seatId: originalSeat });
		const restored = await connect(url, roomId, "B", original!.token);
		await sync([restored, spectator, host!]);
		expect(view(restored)).toMatchObject({ vote: null, waitingSeatId: null, me: me(original!) });
		expect(seatId(restored)).toBe(originalSeat);
		expect(table(restored).hand).toEqual(originalHand);
		expect(table(spectator).hand).toEqual([]);
		await succeed(host!, send(host!, originalSeat));
	});

	it.each(["disconnected", "still connected"])("cancels an old vote when a frozen voter reconnects (%s)", async function (status) {
		const { url, roomId, group: [host, voter, original] } = await seatedMatch(["A", "B", "C"]);
		const spectator = await connect(url, roomId, "Katsoja");
		const originalSeat = seatId(original!);
		await disconnect(original!, spectator);
		await succeed(spectator, { kind: "request-seat", seatId: originalSeat });
		await sync([host!, voter!, spectator]);
		await succeed(voter!, { kind: "vote", approve: true });
		await sync([host!, voter!, spectator]);
		if (status === "disconnected") {
			await disconnect(voter!, spectator);
			expect(view(spectator).vote).toBeNull();
		}
		const restored = await connect(url, roomId, "B", voter!.token);
		await sync([restored, spectator, host!]);
		expect(view(spectator).vote).toBeNull();
		await succeed(spectator, { kind: "request-seat", seatId: originalSeat });
		expect(view(spectator).vote).toMatchObject({ voters: expect.arrayContaining([me(host!), me(restored)]), approvals: [] });
	});

	it("uses a strict frozen majority, rejecting a lost vote and transferring with two of three approvals", async function () {
		const { url, roomId, group: [host, second, third, original] } = await seatedMatch(["A", "B", "C", "D"]);
		const spectator = await connect(url, roomId, "Uusi");
		const originalSeat = seatId(original!);
		await disconnect(original!, spectator);
		const connected = [host!, second!, third!, spectator];
		await succeed(spectator, { kind: "request-seat", seatId: originalSeat });
		expect(new Set(view(spectator).vote?.voters)).toEqual(new Set([me(host!), me(second!), me(third!)]));
		expect(await act(spectator, { kind: "vote", approve: true })).toMatchObject({ ok: false });
		await sync(connected);
		await succeed(third!, { kind: "vote", approve: false });
		await sync(connected);
		expect(view(spectator).vote?.rejected).toEqual([me(third!)]);
		await succeed(second!, { kind: "vote", approve: false });
		await sync(connected);
		expect(view(spectator).vote).toBeNull();
		expect(table(spectator).hand).toEqual([]);
		await succeed(spectator, { kind: "request-seat", seatId: originalSeat });
		await sync(connected);
		const staleRevision = view(second!).revision;
		await succeed(third!, { kind: "vote", approve: false });
		await sync(connected);
		expect(await act(second!, { kind: "vote", approve: true }, staleRevision)).toMatchObject({ ok: false });
		expect(view(spectator).vote?.approvals).toEqual([]);
		await succeed(second!, { kind: "vote", approve: true });
		await sync(connected);
		expect(view(spectator).vote?.approvals).toEqual([me(second!)]);
		await succeed(host!, { kind: "vote", approve: true });
		await sync(connected);
		expect(view(spectator).vote).toBeNull();
		expect(seatId(spectator)).toBe(originalSeat);
	});

	it("rejects AFK replacement at exactly one minute and cancels an eligible request on response", async function () {
		let time = 1000;
		const { url, roomId, group: [host, target] } = await seatedMatch(["A", "B"], { now: () => time });
		const spectator = await connect(url, roomId, "Katsoja");
		await sync([host!, target!, spectator]);
		const promptAt = view(spectator).promptAt;
		expect(promptAt).toBe(time);
		const active = seatId(host!);
		const inactive = seatId(target!);
		expect(table(host!).activeSeatId).toBe(active);
		time = promptAt! + 60000;
		expect(await act(spectator, { kind: "request-seat", seatId: active })).toMatchObject({ ok: false });
		time++;
		expect(await act(spectator, { kind: "request-seat", seatId: inactive })).toMatchObject({ ok: false });
		await succeed(spectator, { kind: "request-seat", seatId: active });
		await sync([host!, target!, spectator]);
		await succeed(host!, send(host!, inactive));
		await sync([host!, target!, spectator]);
		expect(view(spectator)).toMatchObject({ vote: null, promptAt: time });
		expect(table(target!).challenge?.card).toBeNull();
		expect(await act(target!, { kind: "vote", approve: true })).toMatchObject({ ok: false });
	});

	it("clears an unrelated vote when a real card resolution ends the match", async function () {
		const { url, roomId, group: [host, receiver, original] } = await seatedMatch(["A", "B", "C"]);
		const spectator = await connect(url, roomId, "Uusi");
		const target = seatId(receiver!);
		await disconnect(original!, spectator);
		await succeed(spectator, { kind: "request-seat", seatId: seatId(original!) });
		const connected = [host!, receiver!, spectator];
		for (let remaining = table(host!).hand.length; remaining > 0 && table(host!).phase !== "ended"; remaining--) {
			await sync(connected);
			await succeed(host!, send(host!, target));
			await sync(connected);
			await succeed(receiver!, { kind: "game", action: { type: "answer", believes: true } });
			await sync(connected);
		}
		expect(table(spectator).phase).toBe("ended");
		expect(table(spectator).lastResolution).toMatchObject({ ended: true, cancelled: false, penaltySeatId: seatId(host!) });
		expect(view(spectator).vote).toBeNull();
		expect(view(spectator).lobby.history.map(entry => entry.id)).toEqual([table(spectator).id]);
		expect(await act(receiver!, { kind: "vote", approve: true })).toMatchObject({ ok: false });
	});

	it("refuses a second seat if the returning spectator already saw the pending card", async function () {
		const { url, roomId, group: [host, receiver, other] } = await seatedMatch(["A", "B", "C"]);
		const senderSeat = seatId(host!);
		const receiverSeat = seatId(receiver!);
		const substitute = await connect(url, roomId, "Uusi");
		await sync([host!, receiver!, other!, substitute]);
		await succeed(host!, send(host!, receiverSeat));
		await disconnect(host!, substitute);
		await succeed(substitute, { kind: "request-seat", seatId: senderSeat });
		await sync([receiver!, other!, substitute]);
		await succeed(receiver!, { kind: "vote", approve: true });
		await sync([receiver!, other!, substitute]);
		await succeed(other!, { kind: "vote", approve: true });
		const returned = await connect(url, roomId, "A", host!.token);
		await disconnect(receiver!, returned);
		await succeed(returned, { kind: "request-seat", seatId: receiverSeat });
		await sync([other!, substitute, returned]);
		await succeed(other!, { kind: "vote", approve: true });
		await sync([other!, substitute, returned]);
		expect(await act(substitute, { kind: "vote", approve: true })).toEqual({ ok: false, error: "Olet jo nähnyt tämän kortin. Odota kierroksen päättymistä." });
		expect(table(returned).hand).toEqual([]);
		expect(view(returned).vote?.approvals).toEqual([me(other!)]);
	});

	it("redistributes a removed hand across three seats and allows a same-name return only as a spectator", async function () {
		const { url, roomId, group: [host, second, third, original] } = await seatedMatch(["A", "B", "C", "Poissa"]);
		const removedSeat = seatId(original!);
		const removedHand = table(original!).hand;
		const others = [host!, second!, third!];
		await disconnect(original!, host!);
		await succeed(host!, { kind: "remove", seatId: removedSeat });
		await sync(others);
		const returned = await connect(url, roomId, "  poissa  ");
		expect(me(returned)).toBe(me(original!));
		expect(member(returned, me(returned))).toMatchObject({ name: "Poissa", seated: false });
		expect(table(returned).seats.find(seat => seat.id === removedSeat)).toMatchObject({ removed: true, handCount: 0 });
		expect(table(returned).hand).toEqual([]);
		expect(view(returned).waitingSeatId).toBeNull();
		const dealt = new Set(others.flatMap(client => table(client).hand.map(card => card.id)));
		expect(dealt.size).toBe(64);
		for (const card of removedHand) { expect(dealt.has(card.id)).toBe(true); }
		expect(await act(returned, { kind: "request-seat", seatId: removedSeat })).toMatchObject({ ok: false });
	});
});

describe("Roachlike computers on the kit", function () {
	it("lets only the host add a ready computer, and removing it clears the countdown", async function () {
		const { runtime, url } = await start(":memory:", { countdownMs: 5000, random: () => 0.25 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const guest = await connect(url, roomId, "B");
		await sync([host, guest]);
		expect(await act(guest, { kind: "add-computer" })).toMatchObject({ ok: false });
		expect(view(guest).members.filter(candidate => candidate.computer)).toEqual([]);
		await succeed(host, { kind: "add-computer" });
		const bot = view(host).members.find(candidate => candidate.computer)!;
		expect(bot).toMatchObject({ name: "🤖 Servola", seated: true, ready: true, online: true });
		await sync([host, guest]);
		await succeed(guest, { kind: "ready", ready: true });
		await sync([host, guest]);
		await succeed(host, { kind: "ready", ready: true });
		expect(view(host).countdownAt).not.toBeNull();
		await succeed(host, { kind: "remove", seatId: bot.id });
		expect(member(host, bot.id)).toBeUndefined();
		expect(view(host).countdownAt).toBeNull();
	});

	it("deals two auto-ready computers with the host and restores their readiness after a lobby restart", async function () {
		const path = databasePath();
		const first = await start(path, { computerDelayMs: 6000 });
		const roomId = await createRoom(first.runtime);
		const host = await connect(first.url, roomId, "A");
		await succeed(host, { kind: "add-computer" });
		await succeed(host, { kind: "add-computer" });
		const bots = view(host).members.filter(candidate => candidate.computer);
		expect(bots.map(bot => bot.name)).toEqual(["🤖 Ruttunen", "🤖 Virtanen"]);
		await deal(host);
		expect(table(host).seats.map(seat => seat.personId)).toEqual([me(host), ...bots.map(bot => bot.id)]);
		expect(await act(host, { kind: "add-computer" })).toMatchObject({ ok: false });
		await succeed(host, { kind: "end" });
		const ended = table(host).id;
		await succeed(host, { kind: "rematch" });
		expect(table(host).id).not.toBe(ended);
		expect(table(host).seats.map(seat => seat.personId)).toEqual([me(host), ...bots.map(bot => bot.id)]);
		await succeed(host, { kind: "end" });
		const rematch = table(host).id;
		await succeed(host, { kind: "lobby" });
		expect(view(host).members.filter(candidate => candidate.computer)).toEqual(bots);
		host.socket.disconnect();
		await stop(first.runtime);
		const second = await start(path);
		const restored = await connect(second.url, roomId, "A", host.token);
		expect(view(restored)).toMatchObject({ hostId: me(host), match: null });
		expect(view(restored).lobby.history.map(entry => entry.id)).toEqual([ended, rematch]);
		expect(view(restored).members.filter(candidate => candidate.computer)).toEqual(bots);
		expect(member(restored, me(host))?.ready).toBe(false);
	});

	it("starts a computer-only match without seating or readying its human host", async function () {
		const { runtime, url } = await start(":memory:", { computerDelayMs: 6000 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		await succeed(host, { kind: "stand" });
		await succeed(host, { kind: "add-computer" });
		const firstBot = view(host).members.find(candidate => candidate.computer)!;
		expect(view(host).countdownAt).toBeNull();
		await succeed(host, { kind: "add-computer" });
		await until(() => view(host).match !== null);
		const bots = view(host).members.filter(candidate => candidate.computer);
		expect(bots).toHaveLength(2);
		expect(bots[0]!.id).toBe(firstBot.id);
		expect(table(host).seats.map(seat => seat.personId)).toEqual(bots.map(bot => bot.id));
		expect(view(host).hostId).toBe(me(host));
		expect(member(host, me(host))).toMatchObject({ seated: false, ready: false });
		expect(table(host).hand).toEqual([]);
	});

	it("plays computer turns until the human has to act", async function () {
		const { runtime, url } = await start(":memory:", { random: () => 0.999, computerDelayMs: 0 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		for (let count = 0; count < 5; count++) { await succeed(host, { kind: "add-computer" }); }
		expect(await act(host, { kind: "add-computer" })).toMatchObject({ ok: false });
		await deal(host);
		function requiredByView(): GameView["seats"][number] {
			const match = table(host);
			const id = match.challenge?.claims.at(-1)?.receiverId ?? match.activeSeatId;
			return match.seats.find(seat => seat.id === id)!;
		}
		await until(() => table(host).phase === "ended" || requiredByView().personId === me(host));
		expect(host.states.some(state => state.match?.challenge?.claims.some(claim => member(host, claim.senderPersonId)?.computer))).toBe(true);
	});

	it("broadcasts a human's face-down claim before the delayed computer response", async function () {
		const computerDelayMs = 180;
		const { runtime, url } = await start(":memory:", { computerDelayMs });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		await succeed(host, { kind: "add-computer" });
		await deal(host);
		const observer = await connect(url, roomId, "Katsoja");
		await sync([host, observer]);
		const botSeat = table(host).seats.find(seat => seat.personId !== me(host))!;
		const before = performance.now();
		await succeed(host, send(host, botSeat.id));
		await until(() => table(observer).lastResolution !== null);
		expect(performance.now() - before).toBeGreaterThanOrEqual(computerDelayMs - 10);
		const claim = observer.states.find(state => state.match?.phase === "response");
		const revealed = observer.states.find(state => state.match?.lastResolution);
		expect(claim?.match).toMatchObject({ challenge: { id: revealed?.match?.lastResolution?.id, card: null }, lastResolution: null });
		expect(claim!.revision).toBeLessThan(revealed!.revision);
	});

	it("recovers exactly one pending computer answer after restart without replaying it", async function () {
		const path = databasePath();
		const first = await start(path, { computerDelayMs: 6000 });
		const roomId = await createRoom(first.runtime);
		const host = await connect(first.url, roomId, "A");
		await succeed(host, { kind: "add-computer" });
		await deal(host);
		const match = table(host);
		const bot = match.seats.find(seat => seat.personId !== me(host))!;
		const card = match.hand[0]!;
		// Use the same deal and real bot policy to pick a claim whose penalty leaves the human to act next.
		const dealt = createMatch(match.id, match.seats.map(seat => ({ id: seat.personId, name: seat.name })), () => 0, 0);
		let claim: Extract<GameAction, { type: "send" }> | undefined;
		for (const creature of CREATURES) {
			const action = { type: "send", cardId: card.id, targetId: bot.id, creature } as const;
			const pending = applyAction(dealt, seatId(host), action, 0);
			const answer = chooseComputerAction(pending, bot.personId);
			if (answer.type === "answer" && answer.believes === (creature === card.creature)) { claim = action; break; }
		}
		if (!claim) { throw new Error("No claim gives the human the next turn"); }
		await succeed(host, { kind: "game", action: claim });
		const pendingId = table(host).challenge!.id;
		expect(table(host).lastResolution).toBeNull();
		host.socket.disconnect();
		await stop(first.runtime);

		const computerDelayMs = 100;
		const second = await start(path, { computerDelayMs });
		const restored = await connect(second.url, roomId, "A", host.token);
		await until(() => table(restored).lastResolution !== null);
		const completed = view(restored);
		expect(completed.match).toMatchObject({ id: match.id, phase: "initiation", activeSeatId: seatId(restored), challenge: null,
			lastResolution: { id: pendingId, receiverPersonId: bot.personId, cancelled: false, card } });
		expect(completed.match!.scores.find(score => score.personId === bot.personId)).toMatchObject({ answersSubmitted: 1 });
		await delay(computerDelayMs * 2);
		expect(view(restored)).toBe(completed);
	});
});

describe("Roachlike presentation on the kit", function () {
	const gentleman = { id: "herrasmiespokeri", version: 1 } as const;
	const ork = { id: "orkkipokka", version: 1 } as const;
	const changeTheme: RoomAction = { kind: "choice", choice: { kind: "set-theme", themeId: gentleman.id } };

	it("exposes only the selected look to an invite and locks theme changes during the countdown", async function () {
		const { runtime, url } = await start(":memory:", { countdownMs: 5000 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const guest = await connect(url, roomId, "B");
		await sync([host, guest]);
		expect(await act(guest, changeTheme)).toMatchObject({ ok: false });
		await succeed(guest, { kind: "ready", ready: true });
		await sync([host, guest]);
		await succeed(host, changeTheme);
		expect(member(host, me(guest))?.ready).toBe(true);
		const publicRoom = await runtime.app.inject({ method: "GET", url: `/api/rooms/${roomId}` });
		expect(publicRoom.json()).toEqual({ id: roomId, gameId: roachlike.id, appearance: { theme: gentleman } });
		await succeed(host, { kind: "ready", ready: true });
		expect(view(host).countdownAt).not.toBeNull();
		expect(await act(host, { kind: "choice", choice: { kind: "set-theme", themeId: ork.id } })).toMatchObject({ ok: false });
		expect(view(host).lobby.theme).toEqual(gentleman);
	});

	it("gives a full table distinct coasters and keeps them when the players rematch", async function () {
		const { runtime, url } = await start(":memory:", { computerDelayMs: 6000 });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		for (let index = 0; index < 5; index++) { await succeed(host, { kind: "add-computer" }); }
		const coasters = view(host).members.map(({ id }) => view(host).lobby.coasters[id]!);
		expect(new Set(coasters.map(coaster => coaster.portrait)).size).toBe(6);
		expect(new Set(coasters.map(coaster => coaster.colour)).size).toBe(6);
		await deal(host);
		await succeed(host, { kind: "end" });
		await succeed(host, { kind: "rematch" });
		expect(table(host).seats.map(({ personId }) => view(host).lobby.coasters[personId])).toEqual(coasters);
	});

	it("lets a seated player pick a free coaster in the lobby, and only then", async function () {
		const { runtime, url } = await start();
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const guest = await connect(url, roomId, "B");
		await sync([host, guest]);
		const pick = (portrait: number): RoomAction => ({ kind: "choice", choice: { kind: "set-coaster", portrait } });
		const before = view(guest).lobby.coasters[me(guest)]!;
		expect(view(guest).lobby.portraitChoices).not.toContain(view(host).lobby.coasters[me(host)]!.portrait);
		await succeed(guest, pick(20));
		await sync([host, guest]);
		expect(view(host).lobby.coasters[me(guest)]).toEqual({ ...before, portrait: 20 });
		expect(view(host).lobby.portraitChoices).not.toContain(20);
		expect(await act(host, pick(20))).toMatchObject({ ok: false });
		await succeed(guest, { kind: "stand" });
		await sync([host, guest]);
		expect(view(guest).lobby.portraitChoices).toEqual([]);
		expect(await act(guest, pick(3))).toMatchObject({ ok: false });
		// The seat's portrait was free for a moment, so the one who comes back gets another.
		await succeed(host, pick(20));
		await sync([host, guest]);
		await succeed(guest, { kind: "sit" });
		await sync([host, guest]);
		expect(view(guest).lobby.coasters[me(guest)]!.portrait).not.toBe(20);
		await deal(host, guest);
		expect(view(host).lobby.portraitChoices).toEqual([]);
		expect(await act(host, pick(3))).toMatchObject({ ok: false });
	});

	it("gives coasters to the members of a room saved with drawn icons", function () {
		const people = ["a", "b", "c", "d", "e", "f", "g"];
		const stored = { theme: ork, history: [], icons: Object.fromEntries(people.map((id, index) => [id, { shape: index % 6, colour: index }])) };
		const restored = roachlike.restoreLobby(stored as unknown as Parameters<typeof roachlike.restoreLobby>[0]);
		expect(restored).not.toHaveProperty("icons");
		expect(Object.keys(restored.coasters)).toEqual(people);
		expect(new Set(people.slice(0, 6).map(id => restored.coasters[id]!.portrait)).size).toBe(6);
		expect(roachlike.restoreLobby(restored)).toEqual(restored);
	});

	it("allows an ended match's player to leave and refuses a rematch without two seats", async function () {
		const { group: [host, guest] } = await seatedMatch(["A", "B"]);
		await succeed(host!, { kind: "end" });
		await sync([host!, guest!]);
		const ended = table(host!).id;
		expect((await command(guest!, { kind: "leave-table" })).ok).toBe(true);
		await until(() => member(host!, me(guest!)) === undefined);
		expect(await act(host!, { kind: "rematch" })).toMatchObject({ ok: false });
		expect(table(host!)).toMatchObject({ id: ended, phase: "ended" });
	});

	it("updates the table and only its current recap, and saves coasters and earlier recaps through restart", async function () {
		const path = databasePath();
		const first = await start(path);
		const roomId = await createRoom(first.runtime);
		const host = await connect(first.url, roomId, "A");
		const guest = await connect(first.url, roomId, "B");
		await deal(host, guest);
		const coasters = view(host).lobby.coasters;
		expect(new Set(Object.values(coasters).map(coaster => coaster.portrait)).size).toBe(2);
		expect(await act(guest, changeTheme)).toMatchObject({ ok: false });
		await succeed(host, changeTheme);
		await sync([host, guest]);
		expect(table(guest).theme).toEqual(gentleman);
		await succeed(host, { kind: "end" });
		const firstId = table(host).id;
		await succeed(host, { kind: "rematch" });
		expect(table(host).theme).toEqual(gentleman);
		await succeed(host, { kind: "end" });
		const secondId = table(host).id;
		await succeed(host, { kind: "choice", choice: { kind: "set-theme", themeId: ork.id } });
		expect(table(host).theme).toEqual(ork);
		await succeed(host, { kind: "lobby" });
		await disconnect(guest, host);
		host.socket.disconnect();
		await stop(first.runtime);

		const second = await start(path);
		const restored = await connect(second.url, roomId, "A", host.token);
		expect(view(restored).lobby).toMatchObject({ theme: ork, coasters, history: [{ id: firstId, theme: gentleman }, { id: secondId, theme: ork }] });
	});
});

describe("Roachlike card privacy at the socket boundary", function () {
	it("keeps every card identity private until known or public throughout a completed match", async function () {
		// Advance the rate-limit clock between human moves, without advancing timers by real seconds.
		let now = 1000;
		const { runtime, url } = await start(":memory:", { computerDelayMs: 1, now: () => now });
		const roomId = await createRoom(runtime);
		const host = await connect(url, roomId, "A");
		const receiver = await connect(url, roomId, "B");
		const predictor = await connect(url, roomId, "C");
		const players = [host, receiver, predictor];
		await sync(players);
		await succeed(host, { kind: "add-computer" });
		await succeed(host, { kind: "add-computer" });
		await deal(...players);
		const firstObserver = await connect(url, roomId, "Katsoja");
		const observer = await connect(url, roomId, "Katselija");
		// Observe both the displaced socket and its replacement, as well as an unrelated spectator.
		const returned = await connect(url, roomId, "Katsoja", firstObserver.token);
		const connected = [...players, returned, observer];
		await sync(connected);

		const initial = table(host);
		const fixture = createMatch(initial.id, initial.seats.map(({ personId, name }) => ({ id: personId, name })), () => 0, now);
		const hands = new Map(fixture.seats.map(seat => [seat.personId, new Set(seat.hand.map(card => card.id))]));
		const cards = new Set(fixture.seats.flatMap(seat => seat.hand.map(card => card.id)));
		expect(cards.size).toBe(64);
		const secret = initial.hand[0]!;
		const firstSend = send(host, seatId(receiver));
		const receiptId = randomUUID();
		const before = view(host).revision;
		expect(await command(host, firstSend, before, receiptId)).toMatchObject({ ok: true });
		await until(() => table(returned).phase === "response");
		await sync(connected);
		const firstClaimId = table(returned).challenge!.id;
		expect(table(receiver).challenge?.card).toBeNull();
		expect(table(predictor).challenge?.canPredict).toBe(true);
		expect(await command(host, firstSend, before, receiptId)).toMatchObject({ ok: true });
		expect(await command(returned, { kind: "end" }, before)).toMatchObject({ ok: false });
		expect(await command(returned, { kind: "game", action: { type: "peek" } })).toMatchObject({ ok: false });
		// The kit submits the eligible computers' predictions together, without changing the prompt.
		await until(() => view(predictor).revision >= before + 2);
		await succeed(predictor, { kind: "game", action: { type: "predict", challengeId: firstClaimId, claimIndex: 0, believes: true } });
		await sync(connected);
		expect(table(predictor).challenge?.prediction).toBe(true);
		expect(table(observer).challenge?.prediction).toBeNull();
		await succeed(receiver, { kind: "game", action: { type: "peek" } });
		await sync(connected);
		expect(table(receiver).challenge?.card).toEqual(secret);
		expect(table(observer).challenge?.card).toBeNull();
		expect(await act(receiver, { kind: "game", action: { type: "answer", believes: true } })).toEqual({ ok: false, error: "Olet jo sitoutunut siirtämään kortin." });
		const computer = initial.seats.find(seat => !players.some(player => me(player) === seat.personId))!;
		await succeed(receiver, { kind: "game", action: { type: "pass", targetId: computer.id, creature: secret.creature } });

		// Humans claim truthfully and prefer to shed a group of matching cards; computers run through real kit timers.
		// Every answer removes another card from circulation, so this loop is bounded by the deck and table size.
		const humans = new Map(players.map(player => [me(player), player]));
		function requiredPlayer(): Client | undefined {
			const match = table(observer);
			const seatId = match.challenge?.claims.at(-1)?.receiverId ?? match.activeSeatId;
			return humans.get(match.seats.find(seat => seat.id === seatId)!.personId);
		}
		for (let step = 0; step < 64 * initial.seats.length && table(observer).phase !== "ended"; step++) {
			await until(() => table(observer).phase === "ended" || requiredPlayer() !== undefined);
			await sync(connected);
			if (table(observer).phase === "ended") { break; }
			// A computer may have changed the required seat while the sockets caught up.
			const player = requiredPlayer();
			if (!player) { continue; }
			const match = table(player);
			now += 1001;
			let action: GameAction;
			if (match.phase === "initiation") {
				const counts = CREATURES.map(creature => match.hand.filter(card => card.creature === creature).length);
				const creature = CREATURES[counts.indexOf(Math.max(...counts))]!;
				const card = match.hand.find(candidate => candidate.creature === creature)!;
				const target = players.find(candidate => candidate !== player)!;
				action = { type: "send", cardId: card.id, targetId: seatId(target), creature };
			}
			else { action = { type: "answer", believes: true }; }
			const revision = view(player).revision;
			const result = await command(player, { kind: "game", action }, revision);
			await until(() => view(player).revision > revision);
			// A scheduled prediction may have advanced the revision while the action was in flight.
			if (!result.ok) { expect(result.error).toContain("Tilanne muuttui"); }
		}

		const final = table(observer);
		expect(final.phase).toBe("ended");
		const [replay] = view(observer).lobby.history;
		expect(replay).toMatchObject({ id: initial.id, reason: expect.stringMatching(/^(matching|empty)$/) });
		const byChallenge = new Map(replay!.resolutions.map(resolution => [resolution.id, resolution]));
		const opening = byChallenge.get(firstClaimId)!;
		expect(opening.card).toEqual(secret);
		expect(opening.claims[0]!.predictions).toEqual(expect.arrayContaining([{ personId: me(predictor), believes: true }]));
		expect(opening.claims[0]!.predictions.some(prediction => !humans.has(prediction.personId))).toBe(true);
		expect(opening.claims[1]).toMatchObject({ senderPersonId: me(receiver), receiverId: computer.id });
		await sync(connected);
		expect((await command(host, { kind: "close-lobby" })).ok).toBe(true);
		await until(() => connected.every(client => client.packets.some(packet => packet.event === "lobby-closed")));

		// A recipient knows only its original hand and cards it sent or inspected. A resolution makes
		// its card public at that revision, not at an earlier occurrence of the challenge or on replay.
		const revealedAt = new Map<string, number>();
		for (const state of observer.states) {
			const resolved = state.match?.lastResolution;
			if (!resolved) { continue; }
			expect(state.match?.challenge?.id).not.toBe(resolved.id);
			if (!revealedAt.has(resolved.card.id)) { revealedAt.set(resolved.card.id, state.revision); }
		}
		expect(revealedAt.size).toBe(replay!.resolutions.length);
		const cardIdentity = new RegExp(`${initial.id}:c\\d+`, "g");
		expect(firstObserver.packets.some(packet => packet.event === "replaced")).toBe(true);
		for (const client of [...connected, firstObserver]) {
			const viewer = me(client);
			const known = new Set(hands.get(viewer));
			for (const packet of client.packets) {
				const state = packet.event === "state" ? packet.args[0] as View : undefined;
				const challenge = state?.match?.challenge;
				if (challenge) {
					const actual = byChallenge.get(challenge.id)!;
					const inspected = challenge.claims.some(claim => claim.senderPersonId === viewer)
						|| (state.match!.phase === "passing" && state.match!.seats.find(seat => seat.id === challenge.claims.at(-1)!.receiverId)?.personId === viewer);
					if (inspected) { known.add(actual.card.id); }
					expect(challenge.card).toEqual(inspected ? actual.card : null);
				}
				// Search the whole payload, including keys, nested strings, extra event arguments and acks.
				const identities = JSON.stringify(packet.args).matchAll(cardIdentity);
				for (const [id] of identities) {
					if (!cards.has(id)) { continue; }
					const visible = state && (known.has(id) || (revealedAt.get(id) ?? Infinity) <= state.revision);
					expect(visible, `${viewer} received ${id} in ${packet.event} at revision ${state?.revision}`).toBe(true);
				}
			}
		}
	});
});

describe("personal match results", function () {
	const people = [{ id: "a", name: "A" }, { id: "b", name: "B" }];

	it("credits the final occupant of a replaced seat with its loss", function () {
		const match = createMatch("table", people, () => 0, 0);
		expect(roachlike.matchResult!(match)).toBeNull();
		const seatId = match.seats.find(seat => seat.personId === "b")!.id;
		const ended = replacePerson(match, seatId, { id: "c", name: "C" });
		ended.phase = "ended";
		ended.endReason = "matching";
		ended.endedAt = 30;
		ended.loserSeatId = seatId;
		expect(roachlike.matchResult!(ended)).toEqual({
			matchId: "table",
			endedAt: 30,
			participants: [
				{ personId: "a", name: "A", outcome: "win" },
				{ personId: "b", name: "B", outcome: "left" },
				{ personId: "c", name: "C", outcome: "loss" }
			]
		});
	});

	it("records a match ended by the host as unfinished", function () {
		const match = endMatch(createMatch("table", people, () => 0, 0), 30);
		expect(roachlike.matchResult!(match)?.participants.map(player => player.outcome)).toEqual(["unfinished", "unfinished"]);
	});
});

describe("an own coaster", function () {
	it("can be chosen at the table by someone who has one, and only then", function () {
		const lobby = roachlike.newLobby();
		roachlike.welcome(lobby, "aino", [], []);
		const seated = { personId: "aino", host: true, seated: ["aino"], playing: false, countdownAt: null };
		expect((roachlike.viewLobby(lobby, seated) as LobbyView).ownCoaster).toBeNull();
		expect(() => roachlike.choose(lobby, { kind: "use-coaster" }, seated, null)).toThrow("Lisää ensin oma lasinalunen profiiliisi.");
		const signedIn = { ...seated, coasterId: "c0a57e75-0000-4000-8000-000000000001" };
		expect((roachlike.viewLobby(lobby, signedIn) as LobbyView).ownCoaster).toBe(signedIn.coasterId);
		roachlike.choose(lobby, { kind: "use-coaster" }, signedIn, null);
		expect(lobby.coasters.aino!.coasterId).toBe(signedIn.coasterId);
		roachlike.choose(lobby, { kind: "set-coaster", portrait: 2 }, signedIn, null);
		expect(lobby.coasters.aino!.coasterId).toBeUndefined();
		expect(() => roachlike.choose(lobby, { kind: "use-coaster" }, { ...signedIn, playing: true }, null)).toThrow();
	});
});
