import { describe, expect, it } from "vitest";
import { ATTACK, daylight, follow, glide, hop, HORIZON, hunt, settle, standing, toScreen, trailSpot, worldWidth, zoomAt, ZOOM } from "./landscape";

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
	it("comes closer on a big screen while everyone is near, and still shows a whole roll ahead", function () {
		const big = { width: 1800, height: 900 };
		const camera = follow([null, 0], 0, big, 32);
		expect(camera.zoom).toBeGreaterThan(follow([null, 0], 0, { ...big, height: 450 }, 32).zoom);
		expect(shows(camera, big, 6)).toBe(true);
	});
	it.each([["wide", WIDE], ["big", { width: 1800, height: 900 }], ["phone", PHONE]])("always shows the prospector in turn on a %s view", function (_name, view) {
		for (let spaces = 1; spaces <= 32; spaces++) {
			for (let place = 0; place < spaces; place++) {
				for (const others of [[], [0], [spaces - 1]]) { expect(shows(follow([place, ...others], place, view, spaces), view, place)).toBe(true); }
			}
		}
	});
	it.each([[[0]], [[3, 11]], [[40, 2, 17]], [[5, 6, 7, 8, 9, 10]]])("sends a wolf of its own to everyone who is out at %j, the furthest one first", function (caught) {
		const { strikes, pack } = hunt(caught);
		expect(strikes.map(strike => strike.place)).toEqual([...caught].sort((a, b) => b - a));
		// There is time to see them come, but nobody waits for long.
		expect(strikes[0]!.ms).toBeGreaterThan(2000);
		expect(strikes.at(-1)!.ms).toBeLessThanOrEqual(6200);
		strikes.forEach(function (strike, index) {
			expect(strike.leave).toBeGreaterThan(strike.ms);
			if (index > 0) { expect(strike.ms).toBeGreaterThan(strikes[index - 1]!.leave); }
		});
		const hunters = pack.filter(wolf => wolf.place !== null);
		expect(hunters.map(wolf => wolf.place)).toEqual(strikes.map(strike => strike.place));
		for (const { place, strike, way } of hunters) {
			expect(way.map(step => step.ms)).toEqual(way.map(step => step.ms).sort((a, b) => a - b));
			// It comes out of the trees on the side of the wild, speeds up, and ends up beside its prospector and not over them.
			const start = way[0]!;
			expect(start.ms).toBeGreaterThanOrEqual(0);
			expect(start.x).toBeGreaterThan(trailSpot(place!).x + 500);
			expect(start.y).toBeLessThan(HORIZON + 60);
			const sprint = way.filter(step => step.ms >= strike! + ATTACK.sprint && step.ms <= strike! + ATTACK.gather);
			const lengths = sprint.slice(1).map((step, index) => sprint[index]!.x - step.x);
			expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
			expect(way.at(-1)!.x - trailSpot(place!).x).toBeGreaterThan(60);
		}
	});
	it("has no wolves when everyone is home", function () { expect(hunt([])).toEqual({ strikes: [], pack: [] }); });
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
