import { describe, expect, it } from "vitest";
import type { Random } from "@takahuone/kit";
import { applyAction, createMatch, type Match } from "../../rules/index";
import { tableEvents } from "./events";

function sequence(...values: number[]): Random {
	let index = 0;
	return function () { return values[index++] ?? 0; };
}
function faces(...dice: number[]): number[] { return dice.map(die => (die - 1) / 6 + 0.01); }
const people = [{ id: "a", name: "Aino" }, { id: "b", name: "Benjamin" }];
function newMatch(): Match { return createMatch("m1", people, sequence(0), 1000); }
function roll(match: Match, dice: number[]): Match { return applyAction(match, match.turn.seatId, { type: "roll" }, sequence(...faces(...dice)), 2000); }
function choose(match: Match, pubs: number[]): Match {
	const option = match.turn.options.findIndex(candidate => candidate.pubs.join() === pubs.join());
	return applyAction(match, match.turn.seatId, { type: "choose", option }, sequence(), 3000);
}
function taxi(match: Match): Match { return applyAction(match, match.turn.seatId, { type: "taxi" }, sequence(), 4000); }
function types(previous: Match, next: Match): string[] { return tableEvents(previous, next).map(event => event.type); }

describe("tableEvents", function () {
	it("emits nothing for the same view", function () {
		const match = newMatch();
		expect(tableEvents(match, match)).toEqual([]);
	});
	it("emits a first roll with its dice and no risk", function () {
		const before = newMatch();
		const after = roll(before, [3, 4, 1, 5]);
		expect(tableEvents(before, after)).toEqual([{ type: "roll", seatId: "s0", dice: [3, 4, 1, 5], risk: 0, again: false, passedOut: false }]);
	});
	it("emits a pour before a second roll", function () {
		const chosen = choose(roll(newMatch(), [3, 4, 1, 5]), [7, 6]);
		const again = roll(chosen, [1, 1, 2, 2]);
		expect(types(chosen, again)).toEqual(["rollAgain", "roll"]);
	});
	it("emits a Pikakierros jump as every round the pint rose", function () {
		const match = createMatch("m1", people, sequence(0), 1000, "speed");
		match.pubs[7]!.coasters.s1 = 1;
		const rolled = roll(match, [3, 4, 6, 6]);
		expect(tableEvents(rolled, choose(rolled, [7, 12]))).toEqual([{ type: "move", seatId: "s0", steps: { 7: 2, 12: 1 }, lastCall: [] }]);
	});
	it("emits a double move as two steps in one pub", function () {
		const rolled = roll(newMatch(), [6, 4, 5, 5]);
		const moved = choose(rolled, [10, 10]);
		expect(tableEvents(rolled, moved)).toEqual([{ type: "move", seatId: "s0", steps: { 10: 2 }, lastCall: [] }]);
	});
	it("marks a pint that reaches the last round", function () {
		let match = choose(roll(newMatch(), [1, 1, 1, 1]), [2, 2]);
		const rolled = roll(match, [1, 1, 1, 1]);
		match = choose(rolled, [2]);
		expect(tableEvents(rolled, match)).toEqual([{ type: "move", seatId: "s0", steps: { 2: 1 }, lastCall: [2] }]);
	});
	it("emits the roll, the spill and the next turn when a roll passes out", function () {
		const three = choose(roll(choose(roll(newMatch(), [1, 1, 1, 2]), [2, 3]), [6, 6, 1, 1]), [12, 2]);
		const out = roll(three, [2, 3, 2, 3]);
		const events = tableEvents(three, out);
		expect(events.map(event => event.type)).toEqual(["rollAgain", "roll", "passOut", "turnEnd", "turnStart"]);
		expect(events[1]).toMatchObject({ type: "roll", dice: [2, 3, 2, 3], passedOut: true });
		expect((events[1] as { risk: number }).risk).toBeGreaterThan(0.5);
		expect(events[2]).toMatchObject({ type: "passOut", seatId: "s0", pints: { 2: 2, 3: 1, 12: 1 } });
		expect(events[4]).toEqual({ type: "turnStart", seatId: "s1" });
	});
	it("emits the pints that slip a round in Varattu pöytä", function () {
		const match = createMatch("m1", people, sequence(0), 1000, "blocking");
		match.pubs[7]!.coasters.s1 = 1;
		const chosen = choose(roll(match, [3, 4, 6, 6]), [7, 12]);
		const events = tableEvents(chosen, taxi(chosen));
		expect(events.map(event => event.type)).toEqual(["taxi", "slip", "turnEnd", "turnStart"]);
		expect(events[1]).toEqual({ type: "slip", seatId: "s0", slips: [{ pub: 7, from: 1 }] });
	});
	it("emits a taxi with the banked pints and a claim with the rivals swept off", function () {
		// s0 banks a coaster in pub 2, then s1 tops pub 2 and claims it.
		const first = taxi(choose(roll(newMatch(), [1, 1, 3, 4]), [2, 7]));
		const climbing = choose(roll(choose(roll(first, [1, 1, 1, 1]), [2, 2]), [1, 1, 1, 1]), [2]);
		const claimed = taxi(climbing);
		const events = tableEvents(climbing, claimed);
		expect(events.map(event => event.type)).toEqual(["taxi", "claim", "turnEnd", "turnStart"]);
		expect(events[0]).toEqual({ type: "taxi", seatId: "s1", pints: { 2: 3 } });
		expect(events[1]).toEqual({ type: "claim", seatId: "s1", pub: 2, rivals: [{ seatId: "s0", round: 1 }] });
	});
	it("emits nothing on a first view because the hook skips it", function () {
		const match = newMatch();
		expect(tableEvents(match, structuredClone(match))).toEqual([]);
	});
});
