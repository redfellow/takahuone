// The landscape in numbers: where things stand, what the camera frames and how light it is.
// The world is measured in its own units. A camera looks at `x` and shows every unit as `zoom` pixels.

export interface Spot { x: number; y: number; /** Things further from the viewer are smaller. */ scale: number }
export interface Camera { x: number; zoom: number }
export interface View { width: number; height: number }

const STEP = 118;
const FIRST = 470;
/** The line where the snow meets the forest. */
export const HORIZON = 285;
/** The height the camera looks at, and how far down the view it lies. */
const EYE = 450;
const EYE_SHARE = 0.66;
export const CABIN = { x: 205, y: 440, width: 400 } as const;
export const ZOOM = { least: 0.2, most: 1.8 } as const;
/** What the camera does by itself stays within these, so that the gold can be told apart. */
const FOLLOW = { least: 0.42, most: 0.95 } as const;
/** Spaces shown beyond the furthest prospector: about as far as a roll takes them. */
const AHEAD = 6;

function between(least: number, value: number, most: number): number { return Math.min(most, Math.max(least, value)); }

/** The trail winds nearer and further as it runs right. `place` may fall between two spaces. */
export function trailSpot(place: number): Spot {
	const y = 452 + 60 * Math.sin(place * 0.8 + 0.4) + 16 * Math.sin(place * 0.29);
	return { x: FIRST + place * STEP, y, scale: 0.85 + (y - 376) / 152 * 0.3 };
}
/** Where a prospector stands: on their space, or in a row at the cabin's door, where each seat has its own place. */
export function standing(place: number | null, slot: number): Spot { return place === null ? { x: CABIN.x - 95 + slot * 62, y: CABIN.y + 34 + slot % 2 * 16, scale: 1 } : trailSpot(place); }
/** How one hop looks: a longer one, over another prospector or through the cabin's door, takes more time and flies higher. */
export function hop(from: Spot, to: Spot): { ms: number; height: number } {
	const length = between(1, Math.hypot(to.x - from.x, to.y - from.y) / STEP, 3);
	return { ms: Math.round(230 * Math.sqrt(length)), height: 14 + 12 * length };
}
/** How far beyond the furthest prospector the wolves set off: out of the camera's view, so that it has time to turn there. */
const PROWL = 1250;
/** How far from its prospector a wolf lands in the snow. */
const POUNCE = 50;
/** The wolves' usual speed in units per millisecond, and the longest that the run past everyone may take. */
const GALLOP = { speed: 0.8, longest: 3400 } as const;
/** The smallest pack. A lone prospector gets more than one wolf. */
const PACK = 3;
export interface Wolf { /** The place of the prospector it goes for. */ place: number; /** How far in front of the trail it runs. */ lane: number; /** When it sets off and when it pounces, in milliseconds. */ start: number; strike: number; from: number }
/** The way of one wolf along the trail, in even steps from where it sets off to its prospector. */
export function prowl({ place, lane, from }: Wolf): Spot[] {
	const to = trailSpot(place).x + POUNCE;
	const steps = Math.max(1, Math.ceil((from - to) / (STEP / 2)));
	return Array.from({ length: steps + 1 }, function (_, step) {
		const x = from + (to - from) * step / steps;
		const spot = trailSpot((x - FIRST) / STEP);
		return { ...spot, y: spot.y + lane };
	});
}
/** Plans the attack on the prospectors at these places. The pack comes from the right, so the one furthest out is caught first. */
export function hunt(caught: readonly number[]): { strikes: { place: number; ms: number }[]; pack: Wolf[] } {
	const places = [...caught].sort((a, b) => b - a);
	if (places.length === 0) { return { strikes: [], pack: [] }; }
	const from = trailSpot(places[0]!).x + PROWL;
	const speed = Math.max(GALLOP.speed, (from - trailSpot(places.at(-1)!).x) / GALLOP.longest);
	const strikes = places.map(place => ({ place, ms: Math.round((from - trailSpot(place).x) / speed) }));
	const pack = Array.from({ length: Math.max(PACK, places.length) }, function (_, index): Wolf {
		const { place, ms } = strikes[index % strikes.length]!;
		// The followers run a little behind and on both sides of the first ones.
		const late = Math.floor(index / strikes.length) * 130;
		return { place, lane: [0, 30, -26][index % 3]!, start: late, strike: ms + late, from };
	});
	return { strikes, pack };
}
/** The trodden path as SVG path data, from the cabin's door to the last space. */
export function trailLine(spaces: number): string {
	const points = [`M${CABIN.x - 60} ${CABIN.y + 12}`, `Q${CABIN.x + 60} ${CABIN.y + 60} ${trailSpot(-1).x} ${trailSpot(-1).y.toFixed(1)}`];
	for (let place = -0.75; place <= spaces - 1; place += 0.25) { const { x, y } = trailSpot(place); points.push(`L${x.toFixed(1)} ${y.toFixed(1)}`); }
	return points.join("");
}
export function worldWidth(spaces: number): number { return trailSpot(spaces - 1).x + 260; }

/** Keeps a camera within the zoom limits and its middle over the landscape. */
export function settle(camera: Camera, view: View, spaces: number): Camera {
	const zoom = between(ZOOM.least, camera.zoom, ZOOM.most);
	const half = view.width / 2 / zoom;
	const width = worldWidth(spaces);
	return { zoom, x: half * 2 >= width ? width / 2 : between(half, camera.x, width - half) };
}
/**
 * Frames the trail from the cabin to a little beyond the furthest prospector, so the view widens as they go and closes in as they return.
 * When that no longer fits, the camera stays with the one whose turn it is.
 */
export function follow(places: readonly (number | null)[], active: number | null, view: View, spaces: number): Camera {
	const furthest = places.reduce<number>((far, place) => Math.max(far, place ?? -1), -1);
	const right = trailSpot(Math.min(spaces - 1, furthest + AHEAD)).x + 110;
	const zoom = between(FOLLOW.least, view.width / right, FOLLOW.most);
	const half = view.width / 2 / zoom;
	const watched = standing(active, 0).x;
	// The prospector in turn stays in the middle part of the view, and the rest shows as much as fits.
	return settle({ zoom, x: between(watched - half * 0.45, Math.max(half, right - half), watched + half * 0.45) }, view, spaces);
}
/** One number of a moving camera and its speed per second. */
export interface Glide { at: number; speed: number }
/** Moves towards `target` without overshooting. The speed never changes in jerks, though the target moves with every step of a walk. */
export function glide({ at, speed }: Glide, target: number, pace: number, seconds: number): Glide {
	const off = at - target;
	const push = (speed + pace * off) * seconds;
	const left = Math.exp(-pace * seconds);
	return { at: target + (off + push) * left, speed: (speed - pace * push) * left };
}
/** Zooms by `factor` and keeps the point under the pointer still. */
export function zoomAt(camera: Camera, factor: number, pointer: number, view: View, spaces: number): Camera {
	const zoom = between(ZOOM.least, camera.zoom * factor, ZOOM.most);
	const offset = pointer - view.width / 2;
	return settle({ zoom, x: camera.x + offset / camera.zoom - offset / zoom }, view, spaces);
}
export function toScreen(camera: Camera, view: View): { left: number; top: number } {
	return { left: view.width / 2 - camera.x * camera.zoom, top: view.height * EYE_SHARE - EYE * camera.zoom };
}

type Colour = readonly [number, number, number];
/** The colour of daylight by the share of torches left: noon, a low sun, dusk, the blue hour and night. */
const DAYLIGHT: readonly (readonly [number, Colour])[] = [[1, [255, 255, 255]], [0.8, [255, 240, 222]], [0.6, [238, 196, 190]], [0.4, [140, 136, 192]], [0.2, [70, 90, 146]], [0, [40, 58, 102]]];
export function daylight(left: number): Colour {
	const share = between(0, left, 1);
	const after = Math.max(1, DAYLIGHT.findIndex(([at]) => at <= share));
	const [from, above] = DAYLIGHT[after - 1]!;
	const [to, below] = DAYLIGHT[after]!;
	const mix = (from - share) / (from - to);
	return [0, 1, 2].map(channel => Math.round(above[channel]! + (below[channel]! - above[channel]!) * mix)) as unknown as Colour;
}
/** How much a flame stands out: not at all at noon, fully at night. */
export function darkness(left: number): number { return between(0, (0.85 - left) / 0.6, 1); }
/** How far a torch lights the snow. The flames sink as the bundle runs out. */
export function torchReach(left: number): number { return left <= 0 ? 60 : 150 + 190 * between(0, left * 1.6, 1); }
/** How strongly each painted sky shows. The dusk lies under the other two. */
export function skies(left: number): { day: number; night: number } { return { day: between(0, (left - 0.6) / 0.25, 1), night: between(0, (0.5 - left) / 0.3, 1) }; }
