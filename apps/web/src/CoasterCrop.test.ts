import { describe, expect, it } from "vitest";
import { CENTRED, clampCrop, cropSource, MAX_ZOOM, originalSize, zoomCrop } from "./CoasterCrop";

describe("the crop of an own coaster", function () {
	it("shows the middle square of a picture at first", function () {
		expect(cropSource(1200, 800, CENTRED)).toEqual({ x: 200, y: 0, side: 800 });
	});
	it("keeps the coaster covered however far the picture is moved or zoomed", function () {
		expect(clampCrop(1200, 800, { zoom: 1, x: 5, y: 5 })).toEqual({ zoom: 1, x: 0.25, y: 0 });
		expect(cropSource(1200, 800, clampCrop(1200, 800, { zoom: 1, x: 5, y: 5 }))).toEqual({ x: 0, y: 0, side: 800 });
		expect(clampCrop(1200, 800, { zoom: 0.2, x: 0, y: 0 }).zoom).toBe(1);
		expect(clampCrop(1200, 800, { zoom: 99, x: 0, y: 0 }).zoom).toBe(MAX_ZOOM);
	});
	it("zooms about the middle", function () {
		const moved = clampCrop(800, 800, { zoom: 2, x: 0.25, y: 0 });
		const before = cropSource(800, 800, moved);
		const after = cropSource(800, 800, zoomCrop(800, 800, moved, 4));
		expect(after.x + after.side / 2).toBeCloseTo(before.x + before.side / 2);
		expect(after.side).toBeCloseTo(before.side / 2);
	});
	it("keeps the whole picture at a size that fits an upload", function () {
		expect(originalSize(6000, 4000, 1024)).toEqual({ width: 1536, height: 1024 });
		expect(originalSize(600, 400, 1024)).toEqual({ width: 600, height: 400 });
		expect(originalSize(10000, 1000, 1024)).toEqual({ width: 4096, height: 410 });
		expect(originalSize(20000, 300, 1024)).toBeNull();
	});
});
