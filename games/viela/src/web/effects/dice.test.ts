import { describe, expect, it } from "vitest";
import { faceTowardViewer } from "./dice-gl";
import { settledPoses } from "./dice";

describe("thrown dice", function () {
	it("rest with the rolled face towards the viewer", function () {
		for (let key = 1; key < 200; key++) {
			const dice = [1, 2, 3, 4].map(index => 1 + ((key * 7 + index * 5) % 6));
			for (const risky of [false, true]) {
				const poses = settledPoses({ key, dice, risky, passedOut: false }, 1000, 500, 50);
				expect(poses.map(faceTowardViewer)).toEqual(dice);
			}
		}
	});

	it("come to rest on the bar top, not in the air", function () {
		const poses = settledPoses({ key: 42, dice: [6, 5, 4, 3], risky: true, passedOut: false }, 1000, 500, 50);
		for (const pose of poses) { expect(Math.abs(pose.lift)).toBeLessThan(0.001); }
	});
});
