import { expect, it } from "vitest";
import type { LoggedEvent } from "../rules/index";
import { remarkOf, saying } from "./describe";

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
