import { describe, expect, it } from "vitest";
import { daylight, follow, glide, hop, hunt, prowl, settle, standing, toScreen, trailSpot, worldWidth, zoomAt, ZOOM } from "./landscape";

const WIDE = { width: 900, height: 450 };
const PHONE = { width: 360, height: 380 };
/** The places whose middle the camera shows. */
function shows(camera: { x: number; zoom: number }, view: typeof WIDE, place: number): boolean { return Math.abs(trailSpot(place).x - camera.x) * camera.zoom <= view.width / 2; }

describe("the landscape", function () {
	it("runs from left to right and keeps its spaces apart", function () {
		for (let place = 1; place < 32; place++) {
			expect(trailSpot(place).x).toBeGreaterThan(trailSpot(place - 1).x + 100);
			expect(trailSpot(place).scale).toBeGreaterThan(0.75);
			expect(trailSpot(place).scale).toBeLessThan(1.25);
		}
	});
	it("widens the view as prospectors go further and closes in as they return", function () {
		const zooms = [null, 4, 8, 12].map(place => follow([place, 0], place, WIDE, 32).zoom);
		expect(zooms).toEqual([...zooms].sort((a, b) => b - a));
		expect(zooms[0]).toBeGreaterThan(zooms.at(-1)! * 1.5);
	});
	it.each([["wide", WIDE], ["phone", PHONE]])("always shows the prospector in turn on a %s view", function (_name, view) {
		for (let spaces = 1; spaces <= 32; spaces++) {
			for (let place = 0; place < spaces; place++) {
				for (const others of [[], [0], [spaces - 1]]) { expect(shows(follow([place, ...others], place, view, spaces), view, place)).toBe(true); }
			}
		}
	});
	it("sends the wolves from beyond the furthest prospector to everyone who is out", function () {
		for (const caught of [[0], [3, 11], [40, 2, 17], [5, 6, 7, 8, 9, 10]]) {
			const { strikes, pack } = hunt(caught);
			expect(strikes.map(strike => strike.place)).toEqual([...caught].sort((a, b) => b - a));
			expect(strikes.map(strike => strike.ms)).toEqual(strikes.map(strike => strike.ms).sort((a, b) => a - b));
			// There is time to see them come, but nobody waits for long.
			expect(strikes[0]!.ms).toBeGreaterThan(600);
			expect(strikes.at(-1)!.ms).toBeLessThanOrEqual(3400);
			expect(pack.length).toBeGreaterThanOrEqual(3);
			expect(new Set(pack.map(wolf => wolf.place))).toEqual(new Set(caught));
			for (const wolf of pack) {
				const way = prowl(wolf).map(spot => spot.x);
				expect(way[0]).toBeGreaterThan(trailSpot(Math.max(...caught)).x + 800);
				expect(way).toEqual([...way].sort((a, b) => b - a));
				expect(Math.abs(way.at(-1)! - trailSpot(wolf.place).x)).toBeLessThan(60);
			}
		}
		expect(hunt([])).toEqual({ strikes: [], pack: [] });
	});
	it("takes a longer and higher hop over another prospector than to the next space", function () {
		const next = hop(trailSpot(4), trailSpot(5));
		const over = hop(trailSpot(4), trailSpot(6));
		expect(over.ms).toBeGreaterThan(next.ms);
		expect(over.height).toBeGreaterThan(next.height);
		expect(hop(standing(null, 0), trailSpot(9)).ms).toBeLessThan(next.ms * 2);
	});
	it("glides after a moving target without jerks and without overshooting", function () {
		let camera = { at: 0, speed: 0 };
		let before = 0;
		for (let frame = 0; frame < 400; frame++) {
			camera = glide(camera, frame < 60 ? Math.ceil((frame + 1) / 15) * 118 : 472, 4.5, 1 / 60);
			expect(Math.abs(camera.speed - before)).toBeLessThan(45);
			expect(camera.at).toBeLessThanOrEqual(472);
			before = camera.speed;
		}
		expect(camera.at).toBeCloseTo(472, 0);
		// A long pause between two frames ends in the same place as many short ones.
		expect(glide({ at: 0, speed: 0 }, 100, 4.5, 1).at).toBeCloseTo(Array.from({ length: 60 }).reduce<{ at: number; speed: number }>(now => glide(now, 100, 4.5, 1 / 60), { at: 0, speed: 0 }).at, 6);
	});
	it("keeps the point under the pointer still while zooming, within limits", function () {
		const before = settle({ x: 2000, zoom: 0.6 }, WIDE, 32);
		const after = zoomAt(before, 1.3, 700, WIDE, 32);
		const world = (700 - toScreen(before, WIDE).left) / before.zoom;
		expect(toScreen(after, WIDE).left + world * after.zoom).toBeCloseTo(700, 5);
		expect(zoomAt(before, 100, 450, WIDE, 32).zoom).toBe(ZOOM.most);
		expect(zoomAt(before, 0.001, 450, WIDE, 32)).toEqual({ zoom: ZOOM.least, x: worldWidth(32) / 2 });
	});
	it("turns bright day into night as the torches burn", function () {
		expect(daylight(1)).toEqual([255, 255, 255]);
		const brightness = [1, 0.8, 0.6, 0.4, 0.2, 0].map(left => daylight(left).reduce((sum, channel) => sum + channel, 0));
		expect(brightness).toEqual([...brightness].sort((a, b) => b - a));
		expect(daylight(0)[2]).toBeGreaterThan(daylight(0)[0]);
	});
});
