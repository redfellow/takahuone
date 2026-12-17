import { describe, expect, it } from "vitest";
import { advance, learn, NOTHING_LEARNT, type Lesson } from "./lessons";

interface Context { turn: boolean; dark: boolean }
const LESSONS: readonly Lesson<Context>[] = [
	{ id: "goal", title: "", text: "", when: () => true },
	{ id: "roll", title: "", text: "", choice: true, when: ({ turn }) => turn },
	{ id: "dark", title: "", text: "", when: ({ dark }) => dark }
];
const WAITING = { turn: false, dark: false };
const ROLLING = { turn: true, dark: false };

describe("lessons", function () {
	it("come one at a time, in their order, and only once", function () {
		const first = advance(LESSONS, ROLLING, "1", NOTHING_LEARNT);
		expect(first.current).toBe("goal");
		const second = advance(LESSONS, ROLLING, "1", learn(first));
		expect(second.current).toBe("roll");
		expect(advance(LESSONS, ROLLING, "1", learn(second)).current).toBeNull();
	});
	it("stay until they are dismissed, unless they are about a choice that has been made", function () {
		const goal = advance(LESSONS, WAITING, "", NOTHING_LEARNT);
		expect(advance(LESSONS, ROLLING, "1", goal).current).toBe("goal");
		const roll = advance(LESSONS, ROLLING, "1", learn(goal));
		expect(advance(LESSONS, WAITING, "", roll)).toMatchObject({ current: null, seen: ["goal", "roll"] });
	});
	it("keep the same progress while nothing changes", function () {
		const goal = advance(LESSONS, WAITING, "", NOTHING_LEARNT);
		expect(advance(LESSONS, { turn: false, dark: true }, "", goal)).toBe(goal);
	});
});
