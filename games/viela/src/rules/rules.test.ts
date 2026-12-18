import { describe, expect, it } from "vitest";
import { GameError, type Random } from "@takahuone/kit";
import { applyAction, createMatch, endMatch, FLAVOUR_COUNT, lapOf, legalOptions, LOG_LIMIT, modeOf, pairingChoices, pairings, passOutChance, previewMove, PUBS, regulars, removeSeat, ROUNDS, roundsRisen, skipTurn, taxiSlips, type GameMode, type Match } from "./index";

const people = [{ id: "a", name: "Aino" }, { id: "b", name: "Benjamin" }, { id: "c", name: "Ceci" }];
/** Random source that returns the given values in order, then 0. */
function sequence(...values: number[]): Random {
	let index = 0;
	return function () { return values[index++] ?? 0; };
}
/** Random values that make rollDie return the given faces. */
function faces(...dice: number[]): number[] { return dice.map(die => (die - 1) / 6 + 0.01); }
function newMatch(count = 2, mode?: GameMode): Match { return createMatch("m1", people.slice(0, count), sequence(0), 1000, mode); }
function rollWith(match: Match, dice: number[], extra: number[] = []): Match {
	return applyAction(match, match.turn.seatId, { type: "roll" }, sequence(...faces(...dice), ...extra), 2000);
}
function chooseKey(match: Match, pubs: number[]): number {
	const index = match.turn.options.findIndex(option => option.pubs.join() === pubs.join());
	expect(index, `option ${pubs.join()} in ${JSON.stringify(match.turn.options)}`).toBeGreaterThanOrEqual(0);
	return index;
}
function choose(match: Match, pubs: number[]): Match {
	return applyAction(match, match.turn.seatId, { type: "choose", option: chooseKey(match, pubs) }, sequence(), 3000);
}
function taxi(match: Match): Match { return applyAction(match, match.turn.seatId, { type: "taxi" }, sequence(), 4000); }

describe("match setup", function () {
	it("builds eleven empty pubs with the right heights", function () {
		const match = newMatch();
		expect(Object.keys(match.pubs).map(Number)).toEqual([...PUBS]);
		expect(ROUNDS[2]).toBe(3); expect(ROUNDS[12]).toBe(3); expect(ROUNDS[7]).toBe(13);
		expect(Object.values(ROUNDS)).toEqual([3, 5, 7, 9, 11, 13, 11, 9, 7, 5, 3]);
		for (const pub of Object.values(match.pubs)) { expect(pub).toEqual({ coasters: {}, regularOf: null }); }
	});
	it("rejects one seat and more than six", function () {
		expect(() => createMatch("x", people.slice(0, 1), sequence(), 0)).toThrow(GameError);
		const seven = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
		expect(() => createMatch("x", seven, sequence(), 0)).toThrow(GameError);
	});
	it("picks the starter at random", function () {
		expect(createMatch("x", people, sequence(0), 0).turn.seatId).toBe("s0");
		expect(createMatch("x", people, sequence(0.99), 0).turn.seatId).toBe("s2");
	});
});

describe("turn structure", function () {
	it("records the whole turn duration independently of the last action and resets the timer on handoff", function () {
		const started = newMatch();
		const chosen = choose(rollWith(started, [1, 2, 3, 4]), [3, 7]);
		const finished = taxi(chosen);
		expect(finished.log.at(-1)).toMatchObject({ durationMs: 3000 });
		expect(finished.turn).toMatchObject({ startedAt: 4000, lastActionAt: 4000 });
	});
	it("counts a lap when the turn comes back to whoever began the night", function () {
		let match = createMatch("m1", people, sequence(0.5), 1000);
		expect(match.turn.seatId).toBe("s1");
		const laps = [lapOf(match)];
		for (let turn = 0; turn < 6; turn++) { match = skipTurn(match, 2000); laps.push(lapOf(match)); }
		expect(laps).toEqual([1, 1, 1, 2, 2, 2, 3]);
	});
	it("keeps counting laps when whoever began the night is removed, on their turn or another's", function () {
		const started = createMatch("m1", people, sequence(0.5), 1000);
		let match = removeSeat(started, "s1", 2000);
		expect([match.turn.seatId, lapOf(match)]).toEqual(["s2", 1]);
		match = skipTurn(match, 3000);
		expect([match.turn.seatId, lapOf(match)]).toEqual(["s0", 1]);
		match = skipTurn(match, 4000);
		expect([match.turn.seatId, lapOf(match)]).toEqual(["s2", 2]);
		match = removeSeat(skipTurn(started, 2000), "s1", 3000);
		expect([match.turn.seatId, lapOf(match)]).toEqual(["s2", 1]);
	});
	it("counts laps past the log's limit and in a match saved before the count", function () {
		let match = newMatch();
		for (let turn = 0; turn < LOG_LIMIT + 2; turn++) { match = skipTurn(match, 2000); }
		expect(match.log).toHaveLength(LOG_LIMIT);
		expect(lapOf(match)).toBe(LOG_LIMIT / 2 + 2);
		const saved = skipTurn(skipTurn(skipTurn(newMatch(), 2000), 2000), 2000);
		delete saved.lap; delete saved.starterSeatId;
		expect(lapOf(saved)).toBe(2);
		expect(lapOf(skipTurn(saved, 3000))).toBe(3);
	});
	it("does not invent a duration for an older saved turn without a start time", function () {
		const legacy = newMatch();
		delete legacy.turn.startedAt;
		const finished = taxi(choose(rollWith(legacy, [1, 2, 3, 4]), [3, 7]));
		expect(finished.log.at(-1)).not.toHaveProperty("durationMs");
		expect(finished.turn.startedAt).toBe(4000);
	});
	it("rejects a taxi before the first roll", function () {
		const match = newMatch();
		expect(() => taxi(match)).toThrow("Heitä ainakin kerran ennen taksia.");
	});
	it("rejects a non-active seat", function () {
		const match = newMatch();
		expect(() => applyAction(match, "s1", { type: "roll" }, sequence(), 0)).toThrow("Ei ole sinun vuorosi.");
	});
	it("requires a choice before rolling again", function () {
		const rolled = rollWith(newMatch(), [1, 2, 3, 4]);
		expect(rolled.turn.phase).toBe("choose");
		expect(() => rollWith(rolled, [1, 1, 1, 1])).toThrow(GameError);
		const chosen = choose(rolled, [3, 7]);
		expect(chosen.turn.phase).toBe("decide");
		expect(rollWith(chosen, [6, 6, 6, 6]).turn.phase).toBe("choose");
	});
});

describe("pairings and legal moves", function () {
	it("offers the three pairings", function () {
		expect(pairings([1, 2, 3, 4])).toEqual([[3, 7], [4, 6], [5, 5]]);
		const rolled = rollWith(newMatch(), [1, 2, 3, 4]);
		expect(rolled.turn.options.map(option => option.pubs)).toEqual([[3, 7], [4, 6], [5, 5]]);
	});
	it("removes duplicate options", function () {
		const rolled = rollWith(newMatch(), [3, 3, 3, 3]);
		expect(rolled.turn.options.map(option => option.pubs)).toEqual([[6, 6]]);
	});
	it("places a new pint above the seat's coaster", function () {
		const match = newMatch();
		match.pubs[6]!.coasters.s0 = 4;
		const moved = choose(rollWith(match, [1, 5, 2, 6]), [6, 8]);
		expect(moved.turn.pints).toEqual({ 6: 5, 8: 1 });
	});
	it("blocks a new pub when all three pints are used", function () {
		const match = newMatch();
		match.turn.pints = { 4: 1, 7: 1, 9: 1 };
		match.turn.phase = "decide";
		const rolled = rollWith(match, [1, 4, 1, 4]);
		expect(rolled.turn.options).toEqual([]);
		expect(rolled.turn.phase).toBe("roll");
		expect(rolled.log.at(-1)?.end).toBe("passed-out");
	});
	it("offers each sum separately when only one pint is free", function () {
		const match = newMatch();
		match.turn.pints = { 4: 1, 7: 1 };
		const options = legalOptions(match, [1, 4, 4, 5]).map(option => option.pubs);
		expect(options).toContainEqual([5]);
		expect(options).toContainEqual([9]);
		expect(options).not.toContainEqual([5, 9]);
	});
	it("uses both sums when possible", function () {
		const moved = choose(rollWith(newMatch(), [2, 4, 3, 5]), [6, 8]);
		expect(moved.turn.pints).toEqual({ 6: 1, 8: 1 });
	});
	it("stops a double sum at the last round", function () {
		const match = newMatch();
		match.turn.pints = { 3: 4 };
		const rolled = rollWith(match, [1, 2, 1, 2]);
		const option = rolled.turn.options.find(candidate => candidate.pubs.includes(3))!;
		expect(option.pubs).toEqual([3]);
		const moved = applyAction(rolled, rolled.turn.seatId, { type: "choose", option: rolled.turn.options.indexOf(option) }, sequence(), 0);
		expect(moved.turn.pints[3]).toBe(5);
	});
	it("never advances a regular pub", function () {
		const match = newMatch();
		match.pubs[7]!.regularOf = "s1";
		const options = legalOptions(match, [1, 6, 1, 6]).map(option => option.pubs);
		expect(options.flat()).not.toContain(7);
	});
	it("ignores client dice by always rolling from the server random source", function () {
		const match = newMatch();
		const action = { type: "roll", dice: [6, 6, 6, 6] } as unknown as { type: "roll" };
		const rolled = applyAction(match, "s0", action, sequence(...faces(1, 1, 1, 1)), 0);
		expect(rolled.turn.dice).toEqual([1, 1, 1, 1]);
	});
});

describe("pairing choices", function () {
	it("keeps a blocked pairing with the reason for each sum", function () {
		const match = newMatch();
		match.turn.pints = { 5: 1, 7: 1, 9: 1 };
		const choices = pairingChoices(match, [2, 3, 4, 5]);
		expect(choices.map(choice => choice.sums)).toEqual([[5, 9], [6, 8], [7, 7]]);
		expect(choices.map(choice => choice.moves)).toEqual([[[5, 9]], [], [[7, 7]]]);
		expect(choices[1]!.blocks).toEqual(["no-pint", "no-pint"]);
	});
	it("offers either sum of a split pairing", function () {
		const match = newMatch();
		match.turn.pints = { 4: 1, 7: 1 };
		const choice = pairingChoices(match, [1, 4, 4, 5])[0]!;
		expect(choice.moves).toEqual([[5], [9]]);
		expect(choice.blocks).toEqual([null, null]);
	});
	it("names a regular pub and the last round as blocks", function () {
		const match = newMatch();
		match.pubs[7]!.regularOf = "s1";
		match.turn.pints = { 3: 4 };
		expect(pairingChoices(match, [1, 6, 1, 2])[0]).toMatchObject({ sums: [7, 3], moves: [[3]], blocks: ["claimed", null] });
		expect(pairingChoices(match, [1, 2, 1, 2])[0]).toMatchObject({ sums: [3, 3], moves: [[3]], blocks: [null, "top"] });
	});
	it("keeps duplicate pairings that legalOptions merges", function () {
		const match = newMatch();
		const choices = pairingChoices(match, [3, 3, 3, 3]);
		expect(choices.map(choice => choice.moves)).toEqual([[[6, 6]], [[6, 6]], [[6, 6]]]);
	});
	it("allows exactly the legal options", function () {
		const match = newMatch();
		match.turn.pints = { 4: 2, 7: 3 };
		match.pubs[9]!.regularOf = "s1";
		for (const dice of [[1, 3, 3, 6], [2, 2, 5, 4], [6, 6, 1, 1], [3, 4, 2, 5]]) {
			const keys = new Set(pairingChoices(match, dice).flatMap(choice => choice.moves.map(move => [...move].sort((x, y) => x - y).join("+"))));
			expect([...keys].sort()).toEqual(legalOptions(match, dice).map(option => [...option.pubs].sort((x, y) => x - y).join("+")).sort());
		}
	});
});

describe("legal-move invariants", function () {
	it("holds over all 1296 dice outcomes on sampled boards", function () {
		const boards: Match[] = [];
		const base = newMatch();
		boards.push(base);
		const busy = structuredClone(base);
		busy.turn.pints = { 2: 2, 7: 12 }; busy.pubs[12]!.regularOf = "s1"; busy.pubs[6]!.coasters.s0 = 10;
		boards.push(busy);
		const full = structuredClone(base);
		full.turn.pints = { 3: 5, 8: 3, 11: 4 }; full.pubs[7]!.regularOf = "s0";
		boards.push(full);
		for (const board of boards) {
			for (let n = 0; n < 1296; n++) {
				const dice = [n % 6 + 1, Math.floor(n / 6) % 6 + 1, Math.floor(n / 36) % 6 + 1, Math.floor(n / 216) + 1];
				const options = legalOptions(board, dice);
				const keys = options.map(option => [...option.pubs].sort((x, y) => x - y).join("+"));
				expect(new Set(keys).size).toBe(keys.length);
				for (const option of options) {
					const next = structuredClone(board);
					next.turn.phase = "choose"; next.turn.options = [option]; next.turn.rolls = [{ dice, chosen: null }];
					const moved = applyAction(next, next.turn.seatId, { type: "choose", option: 0 }, sequence(), 0);
					expect(Object.keys(moved.turn.pints).length).toBeLessThanOrEqual(3);
					for (const [pub, round] of Object.entries(moved.turn.pints)) {
						expect(round).toBeLessThanOrEqual(ROUNDS[Number(pub) as 2]);
						expect(board.pubs[Number(pub)]!.regularOf).toBeNull();
					}
				}
			}
		}
	});
});

describe("passing out", function () {
	it("drops the turn's progress, keeps coasters and passes play", function () {
		let match = newMatch();
		match.pubs[2]!.coasters.s0 = 1;
		match = choose(rollWith(match, [1, 1, 2, 2]), [2, 4]);
		match = choose(rollWith(match, [1, 1, 2, 2]), [2, 4]);
		match.pubs[7]!.regularOf = "s1"; match.pubs[3]!.regularOf = "s1";
		match.turn.pints[11] = 1; // three pints: 2, 4, 11
		const out = rollWith(match, [1, 6, 1, 6], [0.6]);
		expect(out.turn.seatId).toBe("s1");
		expect(out.turn.pints).toEqual({});
		expect(out.pubs[2]!.coasters.s0).toBe(1);
		expect(out.pubs[4]!.coasters.s0).toBeUndefined();
		const entry = out.log.at(-1)!;
		expect(entry.end).toBe("passed-out");
		expect(entry.flavour).toBe(Math.floor(0.6 * FLAVOUR_COUNT));
		expect(entry.rolls.at(-1)).toEqual({ dice: [1, 6, 1, 6], chosen: null });
	});
});

describe("taxi, regular pubs and winning", function () {
	it("moves the coaster to the pint's round", function () {
		const match = newMatch();
		match.pubs[8]!.coasters.s0 = 2;
		match.turn.pints = { 8: 5 }; match.turn.phase = "decide"; match.turn.rolls = [{ dice: [4, 4, 4, 4], chosen: [8] }];
		const after = taxi(match);
		expect(after.pubs[8]!.coasters.s0).toBe(5);
		expect(after.turn).toMatchObject({ seatId: "s1", phase: "roll", pints: {} });
		expect(after.log.at(-1)).toMatchObject({ seatId: "s0", end: "taxi", claimed: [] });
	});
	it("claims a pub at its last round and sweeps rival coasters", function () {
		const match = newMatch();
		match.pubs[2]!.coasters.s1 = 1;
		match.turn.pints = { 2: 3 }; match.turn.phase = "decide";
		const after = taxi(match);
		expect(after.pubs[2]).toEqual({ coasters: { s0: 3 }, regularOf: "s0" });
		expect(after.log.at(-1)?.claimed).toEqual([2]);
		expect(legalOptions(after, [1, 1, 1, 1]).flatMap(option => option.pubs)).not.toContain(2);
	});
	it("ends the match with a third regular pub", function () {
		const match = newMatch();
		match.pubs[2]!.regularOf = "s0"; match.pubs[12]!.regularOf = "s0";
		match.turn.pints = { 3: 5 }; match.turn.phase = "decide";
		const after = taxi(match);
		expect(after.endReason).toBe("won");
		expect(after.winnerSeatId).toBe("s0");
		expect(regulars(after, "s0")).toEqual([2, 3, 12]);
		expect(after.log.at(-1)?.end).toBe("won");
		expect(() => applyAction(after, after.turn.seatId, { type: "roll" }, sequence(), 0)).toThrow("Peli on jo päättynyt.");
	});
	it("wins at once when a choice completes a third regular pub, without a taxi", function () {
		const match = newMatch();
		match.pubs[2]!.regularOf = "s0"; match.pubs[12]!.regularOf = "s0";
		match.pubs[3]!.coasters.s1 = 2;
		match.turn.pints = { 3: 4 }; match.turn.phase = "decide";
		const after = choose(rollWith(match, [1, 2, 6, 6]), [3]);
		expect(after.endReason).toBe("won");
		expect(after.winnerSeatId).toBe("s0");
		expect(regulars(after, "s0")).toEqual([2, 3, 12]);
		expect(after.pubs[3]!.coasters).toEqual({ s0: 5 });
		expect(after.log.at(-1)).toMatchObject({ seatId: "s0", end: "won", claimed: [3] });
		expect(after.log.at(-1)?.rolls.at(-1)).toMatchObject({ dice: [1, 2, 6, 6], chosen: [3] });
	});
	it("wins at once when one choice completes two pubs for a third", function () {
		const match = newMatch();
		match.pubs[2]!.regularOf = "s0";
		match.turn.pints = { 3: 4, 11: 4 }; match.turn.phase = "decide";
		const after = choose(rollWith(match, [1, 2, 5, 6]), [3, 11]);
		expect(after.endReason).toBe("won");
		expect(regulars(after, "s0")).toEqual([2, 3, 11]);
	});
	it("keeps the turn going when a completed pub is not the third", function () {
		const match = newMatch();
		match.pubs[2]!.regularOf = "s0";
		match.turn.pints = { 3: 4 }; match.turn.phase = "decide";
		const after = choose(rollWith(match, [1, 2, 6, 6]), [3, 12]);
		expect(after.endReason).toBeNull();
		expect(after.turn).toMatchObject({ seatId: "s0", phase: "decide", pints: { 3: 5, 12: 1 } });
		expect(after.pubs[3]!.regularOf).toBeNull();
	});
	it("keeps the most recent 200 turns in the log", function () {
		let match = newMatch();
		for (let turn = 0; turn < 205; turn++) { match = skipTurn(match, 5000 + turn); }
		expect(match.log).toHaveLength(200);
		expect(match.log.every(entry => entry.end === "skipped")).toBe(true);
	});
	it("logs every roll and choice of a turn", function () {
		let match = choose(rollWith(newMatch(), [1, 2, 3, 4]), [3, 7]);
		match = choose(rollWith(match, [1, 2, 3, 4]), [4]);
		match = taxi(match);
		expect(match.log.at(-1)).toMatchObject({ end: "taxi", rolls: [{ dice: [1, 2, 3, 4], chosen: [3, 7] }, { dice: [1, 2, 3, 4], chosen: [4] }] });
	});
});

describe("departures", function () {
	it("skips a turn without touching coasters", function () {
		const match = choose(rollWith(newMatch(), [1, 2, 3, 4]), [3, 7]);
		match.pubs[9]!.coasters.s0 = 2;
		const skipped = skipTurn(match, 9000);
		expect(skipped.turn).toMatchObject({ seatId: "s1", pints: {}, lastActionAt: 9000 });
		expect(skipped.pubs[9]!.coasters.s0).toBe(2);
		expect(skipped.log.at(-1)?.end).toBe("skipped");
	});
	it("removes a seat's coasters, reopens its pubs and passes the turn", function () {
		const match = newMatch(3);
		match.pubs[5]!.coasters = { s0: 3, s1: 2 };
		match.pubs[2]!.regularOf = "s0"; match.pubs[2]!.coasters = { s0: 3 };
		match.turn.pints = { 6: 1 };
		const after = removeSeat(match, "s0", 5000);
		expect(after.seats[0]!.removed).toBe(true);
		expect(after.pubs[5]!.coasters).toEqual({ s1: 2 });
		expect(after.pubs[2]).toEqual({ coasters: {}, regularOf: null });
		expect(after.turn).toMatchObject({ seatId: "s1", pints: {} });
		expect(after.endReason).toBeNull();
		const later = taxi(choose(rollWith(after, [1, 2, 3, 4]), [3, 7]));
		expect(later.turn.seatId).toBe("s2");
		expect(taxi(choose(rollWith(later, [1, 2, 3, 4]), [3, 7])).turn.seatId).toBe("s1");
	});
	it("ends without a winner when fewer than two seats remain", function () {
		const after = removeSeat(newMatch(2), "s1", 5000);
		expect(after.endReason).toBe("too-few-players");
		expect(after.winnerSeatId).toBeNull();
	});
	it("lets the host end the match without a winner", function () {
		const after = endMatch(newMatch(), 6000);
		expect(after).toMatchObject({ endReason: "ended-by-host", winnerSeatId: null, endedAt: 6000 });
	});
});

describe("pass-out chance", function () {
	it("is zero on an empty board with no pints out", function () {
		expect(passOutChance(newMatch())).toBe(0);
	});
	it("matches a direct count with three pints in pubs 2, 3 and 12", function () {
		let match = newMatch();
		match = choose(rollWith(match, [1, 1, 1, 2]), [2, 3]);
		match = choose(rollWith(match, [6, 6, 1, 1]), [12, 2]);
		expect(Object.keys(match.turn.pints).map(Number).sort((a, b) => a - b)).toEqual([2, 3, 12]);
		// With all three pints out, a roll is stuck unless some pair sums to 2, 3 or 12 (none of them is topped yet).
		let stuck = 0;
		for (let roll = 0; roll < 1296; roll++) {
			const dice = [roll % 6 + 1, Math.floor(roll / 6) % 6 + 1, Math.floor(roll / 36) % 6 + 1, Math.floor(roll / 216) % 6 + 1];
			if (!pairings(dice).flat().some(sum => sum === 2 || sum === 3 || sum === 12)) { stuck++; }
		}
		expect(passOutChance(match)).toBeCloseTo(stuck / 1296, 10);
		expect(passOutChance(match)).toBeGreaterThan(0.5);
	});
});

describe("game modes", function () {
	it("starts classic, and reads a match saved before modes as classic", function () {
		expect(newMatch().mode).toBe("classic");
		const saved = newMatch();
		delete saved.mode;
		expect(modeOf(saved)).toBe("classic");
		expect(newMatch(2, "speed").mode).toBe("speed");
	});
	it("in Pikakierros jumps a rival's coaster", function () {
		const match = newMatch(2, "speed");
		match.pubs[7]!.coasters.s1 = 3;
		match.turn.pints = { 7: 2 }; match.turn.phase = "decide";
		expect(choose(rollWith(match, [3, 4, 1, 1]), [7, 2]).turn.pints).toEqual({ 7: 4, 2: 1 });
	});
	it("in Perinteinen lands beside a rival's coaster", function () {
		const match = newMatch(2, "classic");
		match.pubs[7]!.coasters.s1 = 3;
		match.turn.pints = { 7: 2 }; match.turn.phase = "decide";
		expect(choose(rollWith(match, [3, 4, 1, 1]), [7, 2]).turn.pints).toEqual({ 7: 3, 2: 1 });
	});
	it("in Pikakierros jumps several coasters at once, on each step of a double sum", function () {
		const match = newMatch(3, "speed");
		match.pubs[7]!.coasters = { s1: 3, s2: 5 };
		match.turn.pints = { 7: 2 }; match.turn.phase = "decide";
		expect(choose(rollWith(match, [3, 4, 3, 4]), [7, 7]).turn.pints).toEqual({ 7: 6 });
		const row = newMatch(3, "speed");
		row.pubs[5]!.coasters = { s1: 1, s2: 2 };
		expect(choose(rollWith(row, [1, 4, 1, 1]), [5, 2]).turn.pints).toEqual({ 5: 3, 2: 1 });
	});
	it("in Pikakierros never passes the last round and ignores the player's own coaster", function () {
		const match = newMatch(3, "speed");
		match.pubs[2]!.coasters = { s1: 1, s2: 2 };
		expect(choose(rollWith(match, [1, 1, 3, 4]), [2, 7]).turn.pints).toEqual({ 2: 3, 7: 1 });
		const own = newMatch(2, "speed");
		own.pubs[7]!.coasters = { s0: 2, s1: 4 };
		expect(choose(rollWith(own, [3, 4, 1, 1]), [7, 2]).turn.pints).toEqual({ 7: 3, 2: 1 });
	});
	/** A match in `mode` whose first seat may call a taxi with these pints. */
	function deciding(count: number, mode: GameMode, pints: Match["turn"]["pints"]): Match {
		const match = newMatch(count, mode);
		match.turn.pints = pints; match.turn.phase = "decide";
		return match;
	}
	it("in Varattu pöytä a taxi from a taken round banks one round less and leaves the rival alone", function () {
		const match = deciding(2, "blocking", { 6: 4, 8: 2 });
		match.pubs[6]!.coasters.s1 = 4; match.pubs[8]!.coasters.s1 = 3;
		expect(taxiSlips(match)).toEqual([{ pub: 6, from: 4 }]);
		const after = taxi(match);
		expect(after.pubs[6]!.coasters).toEqual({ s0: 3, s1: 4 });
		expect(after.pubs[8]!.coasters).toEqual({ s0: 2, s1: 3 });
		expect(after.log.at(-1)).toMatchObject({ end: "taxi", banked: 5, slipped: [{ pub: 6, from: 4 }] });
		expect(after.turn.seatId).toBe("s1");
	});
	it("in Varattu pöytä banks nothing from a taken first round", function () {
		const match = deciding(2, "blocking", { 7: 1 });
		match.pubs[7]!.coasters.s1 = 1;
		const after = taxi(match);
		expect(after.pubs[7]!.coasters).toEqual({ s1: 1 });
		expect(after.log.at(-1)).toMatchObject({ banked: 0 });
	});
	it("in Varattu pöytä never slips below the player's own coaster, nor more than one round", function () {
		const match = deciding(3, "blocking", { 7: 5 });
		match.pubs[7]!.coasters = { s0: 4, s1: 5, s2: 5 };
		expect(taxi(match).pubs[7]!.coasters).toEqual({ s0: 4, s1: 5, s2: 5 });
		const stacked = deciding(3, "blocking", { 7: 5 });
		stacked.pubs[7]!.coasters = { s1: 5, s2: 4 };
		expect(taxi(stacked).pubs[7]!.coasters).toEqual({ s0: 4, s1: 5, s2: 4 });
	});
	it("in Varattu pöytä a pint that moves past the rival banks in full", function () {
		const match = deciding(2, "blocking", { 6: 4 });
		match.pubs[6]!.coasters.s1 = 4;
		const moved = choose(rollWith(match, [3, 3, 1, 1]), [6, 2]);
		expect(moved.turn.pints).toEqual({ 6: 5, 2: 1 });
		expect(taxi(moved).pubs[6]!.coasters).toEqual({ s0: 5, s1: 4 });
	});
	it("slips no pint in the other modes", function () {
		for (const mode of ["classic", "speed"] as const) {
			const match = deciding(2, mode, { 6: 4 });
			match.pubs[6]!.coasters.s1 = 4;
			const after = taxi(match);
			expect(after.pubs[6]!.coasters).toEqual({ s0: 4, s1: 4 });
			expect(after.log.at(-1)).not.toHaveProperty("slipped");
		}
	});
	it("in Varattu pöytä wins at once when a choice completes a third regular pub beside a taken round", function () {
		const match = deciding(2, "blocking", { 3: 4, 6: 4 });
		match.pubs[2]!.regularOf = "s0"; match.pubs[12]!.regularOf = "s0";
		match.pubs[6]!.coasters.s1 = 4;
		const after = choose(rollWith(match, [1, 2, 6, 6]), [3]);
		expect(after.endReason).toBe("won");
		expect(regulars(after, "s0")).toEqual([2, 3, 12]);
		expect(after.pubs[6]!.coasters).toEqual({ s0: 3, s1: 4 });
	});
	it("previews a Pikakierros jump where the move will land", function () {
		const match = newMatch(2, "speed");
		match.pubs[7]!.coasters.s1 = 3;
		match.turn.pints = { 7: 2 };
		expect(previewMove(match, [7])).toEqual({ 7: 4 });
		expect(previewMove({ ...match, mode: "classic" }, [7])).toEqual({ 7: 3 });
	});
	it("logs the rounds a taxi banks, counting a Pikakierros jump", function () {
		const match = newMatch(2, "speed");
		match.pubs[7]!.coasters.s1 = 1;
		const after = taxi(choose(rollWith(match, [3, 4, 2, 2]), [7, 4]));
		expect(after.pubs[7]!.coasters.s0).toBe(2);
		expect(after.log.at(-1)).toMatchObject({ end: "taxi", banked: 3 });
	});
	it("in Pikakierros the pass-out chance follows the jump", function () {
		// A rival's coaster on round 1 of pub 2: four ones leave the pint on round 2 classically, and on the last round with the jump.
		function afterFourOnes(mode: GameMode): Match {
			const match = newMatch(2, mode);
			match.pubs[2]!.coasters.s1 = 1;
			const option = legalOptions(rollWith(match, [1, 1, 1, 1]), [1, 1, 1, 1])[0]!;
			return choose(rollWith(match, [1, 1, 1, 1]), option.pubs);
		}
		const classic = afterFourOnes("classic");
		const speed = afterFourOnes("speed");
		expect(classic.turn.pints).toEqual({ 2: 2 });
		expect(speed.turn.pints).toEqual({ 2: 3 });
		expect(passOutChance(classic)).toBe(0);
		// Only another four ones, which can move nothing but the finished pub 2, passes out.
		expect(passOutChance(speed)).toBeCloseTo(1 / 1296, 10);
	});
	it("records how far each chosen pint rose, a Pikakierros jump included", function () {
		const match = newMatch(2, "speed");
		match.pubs[7]!.coasters.s1 = 3;
		match.turn.pints = { 7: 2 }; match.turn.phase = "decide";
		const after = choose(rollWith(match, [3, 4, 1, 1]), [7, 2]);
		expect(after.turn.rolls.at(-1)).toMatchObject({ chosen: [7, 2], rose: { 7: 2, 2: 1 } });
		expect(roundsRisen(after.turn.rolls.at(-1)!, 7)).toBe(2);
		expect(roundsRisen({ dice: [1, 1, 1, 1], chosen: [2, 2] }, 2)).toBe(2);
	});
	it("in Pikakierros loses a double sum's second step when the jump reaches the last round", function () {
		const match = newMatch(3, "speed");
		match.pubs[2]!.coasters = { s1: 1, s2: 2 };
		const rolled = rollWith(match, [1, 1, 1, 1]);
		expect(rolled.turn.options.map(option => option.pubs)).toEqual([[2]]);
		expect(choose(rolled, [2]).turn.pints).toEqual({ 2: 3 });
	});
	it("neither jumps nor slips on a removed seat's coaster", function () {
		for (const mode of ["speed", "blocking"] as const) {
			let match = newMatch(3, mode);
			match.pubs[7]!.coasters.s2 = 3;
			match = removeSeat(match, "s2", 1500);
			match.turn.pints = { 7: 2 }; match.turn.phase = "decide";
			const after = choose(rollWith(match, [3, 4, 1, 1]), [7, 2]);
			expect(after.turn.pints).toEqual({ 7: 3, 2: 1 });
			expect(taxiSlips(after)).toEqual([]);
		}
	});
});
