import { describe, expect, it } from "vitest";
import { LOG_LIMIT, type Match, type TurnLogEntry } from "@viela/game";
import { nightRecap } from "./recap";

function turn(seatId: string, end: TurnLogEntry["end"], chosen: (number[] | null)[], claimed: number[] = []): TurnLogEntry {
	return { seatId, name: seatId, end, flavour: null, claimed, rolls: chosen.map(picks => ({ dice: [1, 1, 1, 1], chosen: picks })) };
}
function match(log: TurnLogEntry[], regularOf: Record<number, string> = {}): Match {
	const pubs: Match["pubs"] = {};
	for (let pub = 2; pub <= 12; pub++) { pubs[pub] = { coasters: {}, regularOf: regularOf[pub] ?? null }; }
	return {
		id: "m", startedAt: 0, endedAt: 1, winnerSeatId: null, endReason: "ended-by-host", pubs, log,
		seats: [{ id: "a", personId: "pa", name: "Aino", removed: false }, { id: "b", personId: "pb", name: "Benjamin", removed: false }],
		turn: { seatId: "a", phase: "roll", lastActionAt: 0, dice: null, options: [], pints: {}, rolls: [] },
	};
}

describe("night recap", function () {
	it("counts regulars, pass-outs, banked rounds and the longest turn", function () {
		const recap = nightRecap(match([
			turn("a", "taxi", [[7, 6], [7], [7]]),
			turn("a", "passed-out", [[4], null]),
			turn("a", "taxi", [[2, 2], [2], [5], [5], [5]], [2]),
		], { 2: "a" }));
		expect(recap.rows[0]).toMatchObject({ name: "Aino", regulars: 1, passOuts: 1, banked: 10, mostRolls: 5 });
		expect(recap.rows[1]).toMatchObject({ name: "Benjamin", regulars: 0, passOuts: 0, banked: 0, mostRolls: 0 });
		expect(recap.partial).toBe(false);
	});
	it("counts the rounds a taxi logged as banked, so a Pikakierros jump counts in full", function () {
		const jumped = { ...turn("a", "taxi", [[7]]), banked: 2 };
		expect(nightRecap(match([jumped])).rows[0]!.banked).toBe(2);
	});
	it("leaves out a title nobody qualifies for", function () {
		const recap = nightRecap(match([turn("a", "taxi", [[7]]), turn("b", "taxi", [[7], [8]])]));
		expect(recap.rows.map(row => row.titles)).toEqual([[], ["rolls"]]);
	});
	it("shares a title on a tie", function () {
		const recap = nightRecap(match([turn("a", "passed-out", [null]), turn("b", "passed-out", [null])]));
		expect(recap.rows.map(row => row.titles)).toEqual([["floor", "rolls"], ["floor", "rolls"]]);
	});
	it("says when the record no longer holds the whole night", function () {
		const log = Array.from({ length: LOG_LIMIT }, (_, index) => turn(index % 2 ? "b" : "a", "taxi", [[7]]));
		expect(nightRecap(match(log)).partial).toBe(true);
	});
});
