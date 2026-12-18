import { expect, it } from "vitest";
import type { LoggedEvent } from "../rules/index";
import { caughtLately, remarkOf, saying } from "./describe";

function take(number: number, seatId = "s0", level = 2): LoggedEvent { return { type: "take", seatId, levels: [level], number }; }

it("varies the comments on gold although turns log their events at a steady pace", function () {
	for (const pace of [3, 6, 9, 12]) {
		const lines = Array.from({ length: 12 }, (_, turn) => saying(take(3 + turn * pace), 32));
		expect(new Set(lines).size).toBeGreaterThanOrEqual(4);
	}
});

it("finds a prospector's latest comment with its gold, and repeats nothing from before the trail was in view", function () {
	const log: LoggedEvent[] = [take(3), take(6, "s1", 4), { type: "turn", seatId: "s0", burnt: 1, torches: 24, number: 7 }];
	expect(remarkOf(log, "s0", 32, 0)).toMatchObject({ number: 3, levels: [2] });
	expect(remarkOf(log, "s1", 32, 0)).toMatchObject({ number: 6, levels: [4] });
	expect(remarkOf(log, "s0", 32, 3)).toBeNull();
});

it("remembers whom the wolves caught until their next turn", function () {
	const log: LoggedEvent[] = [{ type: "wolves", seatIds: ["s0", "s1", "s2"], number: 1 }, { type: "results", expedition: 1, number: 2 }, { type: "expedition", expedition: 2, number: 3 }];
	expect([...caughtLately(log)]).toEqual(["s0", "s1", "s2"]);
	log.push({ type: "roll", seatId: "s2", dice: [1, 1], load: 0, turned: false, from: null, path: [0, 1], number: 4 }, { type: "skip", seatId: "s0", number: 5 });
	expect([...caughtLately(log)]).toEqual(["s1"]);
});
