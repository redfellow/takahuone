import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { io, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { GameError } from "../../../../../packages/kit/src/index";
import type { Reply, RoomAction, RoomView } from "../../../../../packages/kit/src/protocol";
import { createRuntime, type GameServer, type Runtime, type RuntimeOptions } from "../../../../../packages/kit/src/server/index";
import {
	applyAction, chooseComputerAction, chooseComputerPrediction, createMatch, CREATURES, endMatch,
	GameError as RoachlikeError, lastClaim, projectMatch, recap, removeSeat, replacePerson,
	type GameAction, type GameView, type Match, type Recap
} from "../../../packages/game/src/index";

interface Lobby { history: Recap[] }
type View = RoomView<GameView, Lobby>;
const computerNames = ["🤖 Ruttunen", "🤖 Virtanen", "🤖 Servola", "🤖 Laakeri", "🤖 Raksutin"] as const;
const actionSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("send"), cardId: z.string(), targetId: z.string(), creature: z.enum(CREATURES) }),
	z.object({ type: z.literal("answer"), believes: z.boolean() }),
	z.object({ type: z.literal("peek") }),
	z.object({ type: z.literal("pass"), targetId: z.string(), creature: z.enum(CREATURES) }),
	z.object({ type: z.literal("predict"), challengeId: z.string(), claimIndex: z.number(), believes: z.boolean() })
]);

function rules<Result>(run: () => Result): Result {
	try { return run(); }
	catch (error) {
		if (error instanceof RoachlikeError) { throw new GameError(error.message); }
		throw error;
	}
}
function requiredSeat(match: Match): Match["seats"][number] {
	const id = match.challenge ? lastClaim(match.challenge).receiverId : match.activeSeatId;
	return match.seats.find(seat => seat.id === id)!;
}

// Only the room contract is adapted here. Decks, moves, hidden views and computers use the standalone rules.
const roachlike: GameServer<Match, Lobby, GameAction, never> = {
	id: "roachlike",
	seats: { min: 2, max: 6 },
	actionSchema,
	choiceSchema: z.never(),
	ownChoices: new Set(),
	notices: { welcome: "Tervetuloa pöytään.", lobby: "Uusi jako." },
	newLobby: () => ({ history: [] }),
	restoreLobby: stored => stored,
	welcome: () => undefined,
	seat: () => undefined,
	leave: () => undefined,
	choose: () => ({}),
	readyKey: () => "roachlike",
	viewLobby: lobby => lobby,
	start: (id, people, _lobby, random, now) => ({ match: createMatch(id, people, random, now) }),
	apply: (match, seatId, action, _random, now) => ({ match: rules(() => applyAction(match, seatId, action, now)) }),
	viewMatch: projectMatch,
	seatsOf: match => match.seats,
	activeSeat: requiredSeat,
	isEnded: match => match.phase === "ended",
	lastActionAt: match => match.startedAt, // This game has no skip-turn action.
	removeSeat: function (match, seatId, random, now) {
		if (match.seats.filter(seat => !seat.removed).length <= 3) { return { kind: "waiting" }; }
		const next = rules(() => removeSeat(match, seatId, random, now));
		return { kind: next.phase === "ended" ? "ended" : "removed", match: next };
	},
	end: (match, now) => ({ match: endMatch(match, now) }),
	replacement: {
		promptKey: match => `${match.phase}:${match.challenge?.id ?? ""}:${match.challenge?.claims.length ?? 0}:${requiredSeat(match).id}`,
		isResponse: action => action.type !== "predict",
		replace: (match, seatId, person) => ({ match: rules(() => replacePerson(match, seatId, person)) })
	},
	computers: {
		names: computerNames,
		fallbackName: index => `🤖 Kusetusbotti ${index}`,
		action: chooseComputerAction,
		prediction: chooseComputerPrediction
	},
	history: {
		record: function (lobby, match) { lobby.history.push(recap(match)); },
		hasEntries: lobby => lobby.history.length > 0
	}
};

interface Client { socket: Socket; states: View[]; token: string }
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
	socket.on("state", (state: View) => states.push(state));
	const reply = await socket.timeout(2000).emitWithAck("join", { roomId, name, token }) as Reply;
	if (!reply.ok || !reply.token) { throw new Error(`Roachlike join failed: ${JSON.stringify(reply)}`); }
	await until(() => states.length > 0);
	return { socket, states, token: reply.token };
}
async function act(client: Client, action: RoomAction<GameAction>, revision = view(client).revision): Promise<Reply> {
	const reply = await client.socket.timeout(2000).emitWithAck("command", { id: randomUUID(), revision, action }) as Reply;
	if (reply.ok) { await until(() => view(client).revision > revision); }
	return reply;
}
async function succeed(client: Client, action: RoomAction<GameAction>): Promise<void> {
	expect(await act(client, action)).toMatchObject({ ok: true });
}
async function deal(...group: Client[]): Promise<void> {
	await sync(group);
	for (const client of group) { await succeed(client, { kind: "ready", ready: true }); }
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
function send(client: Client, targetId: string): RoomAction<GameAction> {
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
		const { runtime, url } = await start(":memory:", { countdownMs: 5000, random: () => 0.5 });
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
