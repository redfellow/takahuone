import { describe, expect, it } from "vitest";
import { optionPairs } from "./Table";

describe("optionPairs", function () {
	it("shows both pairs of a two-pub option", function () {
		expect(optionPairs([3, 4, 1, 5], { pairing: 0, pubs: [7, 6] })).toEqual([
			{ dice: [3, 4], indices: [0, 1], sum: 7, used: true },
			{ dice: [1, 5], indices: [2, 3], sum: 6, used: true }
		]);
	});
	it("marks the pair that moves no pint unused", function () {
		expect(optionPairs([3, 4, 1, 5], { pairing: 1, pubs: [9] }).map(pair => pair.used)).toEqual([false, true]);
	});
	it("uses only one of two equal sums when the option advances once", function () {
		expect(optionPairs([1, 1, 1, 1], { pairing: 0, pubs: [2] }).map(pair => pair.used)).toEqual([true, false]);
	});
});
