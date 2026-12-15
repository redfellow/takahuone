import { describe, expect, it } from "vitest";
import { LOG_LIMIT, type Match, type TurnLogEntry } from "../rules/index";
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
		const recap = nightRecap(match([turn("a", "taxi", [[7], [7]]), turn("b", "taxi", [[7], [8]], [7])]));
		expect(recap.awards.map(award => award.title)).toEqual(["rolls", "banked"]);
	});
	it("shares a title on a tie", function () {
		const recap = nightRecap(match([turn("a", "passed-out", [null]), turn("b", "passed-out", [null])]));
		expect(recap.awards.find(award => award.title === "floor")).toMatchObject({
			count: 1,
			recipients: [{ name: "Aino" }, { name: "Benjamin" }],
		});
	});
	it("awards rounds banked by winning as well as taxis", function () {
		const recap = nightRecap(match([{ ...turn("a", "taxi", [[7]]), banked: 4 }, { ...turn("b", "won", [[2]]), banked: 6 }]));
		expect(recap.awards.find(award => award.title === "banked")).toMatchObject({ count: 6, recipients: [{ name: "Benjamin" }] });
	});
	it("counts quick taxis, distinct pub tours, multiple claims, and comebacks", function () {
		const recap = nightRecap(match([
			turn("a", "passed-out", [[2, 2], [3], [4], null]),
			turn("b", "taxi", [[5]]),
			turn("a", "won", [[2, 2], [3], [4]], [2, 3]),
		]));
		expect(recap.awards.slice(3)).toMatchObject([
			{ title: "quickTaxi", count: 1, recipients: [{ name: "Benjamin" }] },
			{ title: "pubTour", count: 2, recipients: [{ name: "Aino" }] },
			{ title: "houseCollector", count: 2, recipients: [{ name: "Aino" }] },
			{ title: "comeback", count: 1, recipients: [{ name: "Aino" }] },
		]);
	});
	it("does not count a skipped turn as an immediate comeback", function () {
		const recap = nightRecap(match([
			turn("a", "passed-out", [null]), turn("a", "skipped", []), turn("a", "taxi", [[2]]),
		]));
		expect(recap.awards.some(award => award.title === "comeback")).toBe(false);
	});
	it("gives tempo awards only to the fastest and slowest qualifiers, keeping the earliest exact ties", function () {
		const recap = nightRecap(match([
			{ ...turn("a", "taxi", [[7]]), durationMs: 120_000 },
			{ ...turn("b", "taxi", [[7]]), durationMs: 128_000 },
			{ ...turn("b", "taxi", [[7]]), durationMs: 14_000 },
			{ ...turn("a", "won", [[7]]), durationMs: 9_000 },
			{ ...turn("b", "passed-out", [null]), durationMs: 9_000 },
			{ ...turn("a", "passed-out", [null]), durationMs: 128_000 },
		]));
		expect(recap.awards.find(award => award.title === "slowDrinker")).toMatchObject({ durationMs: 128_000, recipients: [{ name: "Benjamin" }] });
		expect(recap.awards.find(award => award.title === "chugger")).toMatchObject({ durationMs: 9_000, recipients: [{ name: "Aino" }] });
	});
	it("uses exact timing thresholds and excludes skipped, removed, and untimed turns", function () {
		const recap = nightRecap(match([
			{ ...turn("a", "taxi", [[7]]), durationMs: 120_000 },
			{ ...turn("b", "taxi", [[7]]), durationMs: 119_999 },
			{ ...turn("b", "won", [[7]]), durationMs: 20_000 },
			{ ...turn("b", "skipped", []), durationMs: 160_000 },
			{ ...turn("b", "removed", []), durationMs: 0 },
			turn("b", "taxi", [[7]]),
		]));
		expect(recap.awards.find(award => award.title === "slowDrinker")).toMatchObject({ durationMs: 120_000, recipients: [{ name: "Aino" }] });
		expect(recap.awards.some(award => award.title === "chugger")).toBe(false);
		expect(nightRecap(match([{ ...turn("b", "taxi", [[7]]), durationMs: 19_999 }])).awards)
			.toContainEqual(expect.objectContaining({ title: "chugger", durationMs: 19_999 }));
	});
	it("says when the record no longer holds the whole night", function () {
		const log = Array.from({ length: LOG_LIMIT }, (_, index) => turn(index % 2 ? "b" : "a", "taxi", [[7]]));
		expect(nightRecap(match(log)).partial).toBe(true);
	});
});
