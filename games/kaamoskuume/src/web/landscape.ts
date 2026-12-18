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
/** A view taller than this is filled by coming closer, not by showing more sky. */
const TALL = 560;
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
/** A wolf at one moment: where it is, how large it looks there, and how well it shows against the dark. */
export interface Step extends Spot { ms: number; shade: number }
export interface Wolf {
	/** The place of the prospector it catches, or null for the ones that only watch from the forest's edge. */
	place: number | null;
	/** When it hits its prospector, in milliseconds from the warning. */
	strike: number | null;
	way: Step[];
	/** How long one round of steps takes, and how far in it the wolf is at first. */
	gait: number; phase: number;
}
export interface Strike { place: number; ms: number; /** When the camera may turn to the next one. */ leave: number }
/**
 * One attack, in milliseconds from the hit: the wolf stalks out of the trees, sprints, gathers itself, launches and hits.
 * It stands over the place until the camera is elsewhere.
 */
export const ATTACK = { stalk: -1900, sprint: -960, gather: -330, launch: -230, reach: -120, down: 150, still: 320, fade: 1500, gone: 1900 } as const;
/** The first hit comes when the eyes have been seen and the wolf has had time to stalk. */
const FIRST_HIT = 2500;
/** The time between two hits: so long that the camera sees each whole attack, but shorter in a big group and for prospectors side by side. */
const BETWEEN = { far: 1700, near: 800, altogether: 3600 } as const;
/** How far from the middle of the wolf its jaws are, so that it ends up beside its prospector and not over them. */
const JAWS = 100;

/** A wolf that breaks out of the trees behind its prospector, always from the side of the wild. */
function hunter(place: number, strike: number, index: number): Wolf {
	const prey = trailSpot(place);
	const size = prey.scale * [1, 0.93, 1.06][index % 3]!;
	const trees = HORIZON + 34 + index % 2 * 12;
	function step(ms: number, dx: number, y: number, scale: number, shade = 1): Step { return { ms: strike + ms, x: prey.x + JAWS + dx, y, scale, shade }; }
	const [edge, start, jump] = [{ x: 590, y: trees }, { x: 520, y: trees + 16 }, { x: 185, y: prey.y + 4 }];
	// The sprint starts slowly and is at its fastest where the wolf leaves the ground.
	const sprint = [0.2, 0.4, 0.6, 0.8, 1].map(function (part): Step {
		const way = part ** 1.7;
		return step(ATTACK.sprint + (ATTACK.gather - ATTACK.sprint) * part, start.x + (jump.x - start.x) * way, start.y + (jump.y - start.y) * way ** 0.8, size * (0.68 + 0.32 * way));
	});
	return {
		place, strike, phase: index * 0.37 % 1, gait: 400 + index % 3 * 25,
		way: [
			step(ATTACK.stalk, edge.x, edge.y, size * 0.6, 0), step(ATTACK.stalk + 350, edge.x - 24, edge.y + 5, size * 0.63), step(ATTACK.sprint, start.x, start.y, size * 0.68), ...sprint,
			step(ATTACK.launch, 140, prey.y + 3, size), step(ATTACK.reach, 66, prey.y + 2, size), step(0, 4, prey.y + 2, size), step(ATTACK.down, -22, prey.y + 4, size), step(ATTACK.still, -14, prey.y + 4, size),
			step(ATTACK.fade, -14, prey.y + 4, size), step(ATTACK.gone, -14, prey.y + 4, size, 0)
		]
	};
}
/** A wolf that shows itself at the forest's edge, takes a few slow steps and watches. */
function watcher({ x }: Spot, dx: number, y: number, scale: number, appears: number, until: number, phase: number): Wolf {
	const step = (ms: number, part: number, shade: number): Step => ({ ms, x: x + dx - 95 * part, y: HORIZON + y + 5 * part, scale, shade });
	return { place: null, strike: null, way: [step(appears, 0, 0), step(appears + 700, 0.2, 1), step(until - 600, 0.9, 1), step(until, 1, 0)], gait: 1250, phase };
}
/** Plans the attack on the prospectors at these places. The pack comes from the wild on the right, so the one furthest out is caught first. */
export function hunt(caught: readonly number[]): { strikes: Strike[]; pack: Wolf[] } {
	const places = [...caught].sort((a, b) => b - a);
	if (places.length === 0) { return { strikes: [], pack: [] }; }
	const most = BETWEEN.altogether / Math.max(1, places.length - 1);
	let ms = FIRST_HIT;
	const hits = places.map(function (place, index) {
		if (index > 0) { ms += Math.min(most, places[index - 1]! - place <= 3 ? BETWEEN.near : BETWEEN.far); }
		return { place, ms: Math.round(ms) };
	});
	const strikes = hits.map((hit, index) => ({ ...hit, leave: hit.ms + between(150, (hits[index + 1]?.ms ?? Infinity) - hit.ms - 950, 750) }));
	const furthest = trailSpot(places[0]!);
	const until = strikes[0]!.leave + 900;
	return { strikes, pack: [...hits.map((hit, index) => hunter(hit.place, hit.ms, index)), watcher(furthest, 250, 22, 0.5, 350, until, 0.1), watcher(furthest, -190, 14, 0.43, 750, until, 0.6)] };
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
export function follow(places: readonly (number | null)[], active: number | null, view: View, spaces: number, hunted = false): Camera {
	const furthest = places.reduce<number>((far, place) => Math.max(far, place ?? -1), -1);
	const right = trailSpot(Math.min(spaces - 1, furthest + AHEAD)).x + 110;
	const zoom = between(FOLLOW.least, view.width / right, FOLLOW.most * Math.max(1, view.height / TALL));
	const half = view.width / 2 / zoom;
	const watched = standing(active, 0).x;
	// In an attack the prospector and their wolf share the middle of the view.
	if (hunted && active !== null) { return settle({ zoom, x: watched + JAWS * 0.8 }, view, spaces); }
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
