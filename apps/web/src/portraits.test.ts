import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GENTLEMEN } from "@viela/protocol";
import { HEAD_CROPS, PAINTING_SIZE } from "./portraits";

describe("character heads", function () {
	it("every character has a head crop inside its painting and a cut head image", function () {
		for (const gentleman of GENTLEMEN) {
			const crop = HEAD_CROPS[gentleman];
			expect(crop, gentleman).toBeDefined();
			const [x, y, diameter] = crop!;
			const side = diameter * PAINTING_SIZE.width;
			expect(x * PAINTING_SIZE.width - side / 2, gentleman).toBeGreaterThanOrEqual(-0.5);
			expect(y * PAINTING_SIZE.height - side / 2, gentleman).toBeGreaterThanOrEqual(-0.5);
			expect(x * PAINTING_SIZE.width + side / 2, gentleman).toBeLessThanOrEqual(PAINTING_SIZE.width + 0.5);
			expect(y * PAINTING_SIZE.height + side / 2, gentleman).toBeLessThanOrEqual(PAINTING_SIZE.height + 0.5);
			const head = resolve(import.meta.dirname, `../public/coasters/heads/${gentleman}.jpg`);
			expect(existsSync(head), `${gentleman} head image; run npm run portraits`).toBe(true);
			// A phone downloads every head in the picker, so each stays small.
			expect(statSync(head).size, gentleman).toBeLessThan(60_000);
		}
	});
});
