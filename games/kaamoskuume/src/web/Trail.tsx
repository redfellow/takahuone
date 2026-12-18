import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { zoomOf } from "@takahuone/kit/web";
import type { PlayerLook } from "../protocol";
import type { PublicMatch, PublicSeat } from "../rules/view";
import { ATTACK, CABIN, darkness, daylight, follow, glide, hop, HORIZON, hunt, settle, skies, standing, toScreen, torchReach, trailLine, trailSpot, worldWidth, zoomAt, type Camera, type Glide, type Spot, type View, type Wolf } from "./landscape";
import { asset } from "./assets";
import { caughtLately, remarkOf, type Remark } from "./describe";
import { Level, Nugget, StashDots } from "./Nugget";
import type { Stage } from "./playback";
import { colourOf, Prospector } from "./Prospector";
import { FI } from "./strings.fi";

/** The light is soft, so it is drawn at a fraction of the size. */
const LIGHT_SCALE = 0.25;
const ZOOM_STEP = 1.35;
const FLICKER_MS = 90;
/** The part of a hop after which the feet are on the snow; the rest of it gives way under the weight. */
const LANDED = 0.84;
/** How quickly the camera catches up with the game and with the viewer's own hand, and the torchlight with its torch. */
const PACE = { game: 4.5, hand: 24, light: 14 } as const;
/** How many pixels sideways a pointer moves before it drags the view. A tap or a scroll past the landscape leaves the camera alone. */
const DRAG_SLOP = 8;
/** How long a comment stays above its prospector: time to notice it and to read it. */
function remarkMs(line: string): number { return 3000 + line.length * 55; }
/** How long the camera waits by a prospector who speaks before it goes to the one in turn. */
const LISTEN_MS = 2800;

function at({ x, y, scale }: Spot): CSSProperties { return { left: x, top: y, "--scale": scale, zIndex: Math.round(y) } as CSSProperties; }

/** Trees, rocks and bushes, always in the same places. */
const SCENERY: readonly { kind: string; spot: Spot }[] = Array.from({ length: 84 }, function (_, index) {
	function random(salt: number): number { const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453; return value - Math.floor(value); }
	const front = index % 6 === 5;
	const y = front ? 575 + random(1) * 40 : 300 + random(1) * 52;
	const kinds = front ? ["bush", "rock"] : ["pine-1", "pine-2", "pine-1", "pine-3", "pine-1", "rock"];
	return { kind: kinds[Math.floor(random(2) * kinds.length)]!, spot: { x: 430 + index * 104 + random(3) * 80, y, scale: front ? 1 : 0.6 + (y - 300) / 52 * 0.3 + random(4) * 0.15 } };
});

/** What a prospector says, for a moment. The line under the trail tells the same to screen readers. */
function SpeechBubble({ remark }: { remark: Remark }): ReactElement | null {
	const [over, setOver] = useState(false);
	useEffect(function () {
		const timer = window.setTimeout(() => setOver(true), remarkMs(remark.line));
		return function () { clearTimeout(timer); };
	}, [remark.line]);
	if (over) { return null; }
	return <span className="trail__remark" style={{ animationDuration: `${remarkMs(remark.line)}ms` }}>{remark.levels && <Nugget levels={remark.levels} />}<q>{remark.line}</q></span>;
}

interface DiggerProps { /** How many torches their load burns right now. */ burnt: number; /** The steps that the gear they wear adds to each roll. */ gear: number; remark: Remark | null; seat: PublicSeat; look: PlayerLook; place: number | null; spot: Spot; active: boolean; mine: boolean; /** Whether the wolves caught them on the expedition that just ended. */ caught: boolean; lit: boolean; reduced: boolean; /** When a wolf hits them, in milliseconds from now. */ hit: number | null }
/** A prospector on the trail. When the place changes, they hop there from where they stood. */
function TrailDigger({ burnt, gear, remark, seat, look, place, spot, active, mine, caught, lit, reduced, hit }: DiggerProps): ReactElement {
	const ground = useRef<HTMLSpanElement>(null);
	const pin = useRef<HTMLSpanElement>(null);
	const last = useRef<{ place: number | null; spot: Spot } | null>(null);
	useLayoutEffect(function () {
		const before = last.current;
		last.current = { place, spot };
		// One whom a wolf knocked over vanishes under the snow and is at the cabin, without getting up to hop there.
		if (!before || before.place === place || reduced || hit !== null && place === null) { return; }
		const { ms, height } = hop(before.spot, spot);
		const lean = spot.x > before.spot.x ? 6 : -6;
		// The way along the snow is measured in the landscape's units and the hop in the pin's own, which grow as the camera backs away.
		// Both add to a hop that has not quite landed yet, so that steps follow each other without a jump.
		ground.current!.animate([
			{ translate: `${before.spot.x - spot.x}px ${before.spot.y - spot.y}px`, easing: "cubic-bezier(0.3, 0.1, 0.7, 0.9)" },
			{ translate: "0 0", offset: LANDED },
			{ translate: "0 0" }
		], { duration: ms, composite: "add" });
		pin.current!.animate([
			{ transform: "translateY(0) rotate(0) scale(1, 1)", easing: "cubic-bezier(0.2, 0.6, 0.5, 1)" },
			{ transform: `translateY(${-height}px) rotate(${lean}deg) scale(0.98, 1.03)`, offset: LANDED / 2, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)" },
			{ transform: "translateY(0) rotate(0) scale(1.06, 0.92)", offset: LANDED, easing: "ease-out" },
			{ transform: "translateY(0) rotate(0) scale(1, 1)" }
		], { duration: ms, composite: "add" });
	});
	useLayoutEffect(function () {
		if (hit === null || reduced || place === null) { return; }
		// They hear the wolf and tremble, and the hit knocks them over towards the cabin.
		const tremble = pin.current!.animate([{ rotate: "-1.6deg" }, { rotate: "1.6deg" }], { delay: hit + ATTACK.sprint, duration: 70, direction: "alternate", iterations: Math.ceil(-ATTACK.sprint / 70) });
		const fall = pin.current!.animate([{ rotate: "0deg", translate: "0 0", easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" }, { rotate: "-52deg", translate: "-30px 0", offset: 0.55, easing: "ease-in-out" }, { rotate: "-44deg", translate: "-34px 0" }], { delay: hit, duration: 260, fill: "forwards" });
		// Once the snow is thick they are gone, or the coaster's bright ring would show through it.
		const vanish = pin.current!.animate([{ opacity: 1 }, { opacity: 0 }], { delay: hit + 170, duration: 110, fill: "forwards" });
		return function () { tremble.cancel(); fall.cancel(); vanish.cancel(); };
	}, [hit === null, place === null]);
	const classes = ["trail__digger", place === null && "trail__digger--home", active && "trail__digger--active", mine && "trail__digger--mine", seat.turned && "trail__digger--turned", gear > 0 && "trail__digger--hat", gear > 1 && "trail__digger--shoes"];
	return <span ref={ground} className={classes.filter(Boolean).join(" ")} style={at(spot)} data-seat={seat.name} aria-hidden="true">
		<span ref={pin} className="trail__pin">
			{gear > 1 && <i className="trail__shoes" />}
			<Prospector look={look} caught={caught && place === null} />
			{gear > 0 && <i className="trail__hat" />}
			{place !== null && <i className={`trail__torch${burnt ? " trail__torch--burning" : lit ? "" : " trail__torch--out"}`} />}
			{burnt > 0 && <b className="trail__burnt">−{burnt}<img src={asset("art/torch-out.webp")} alt="" /></b>}
			{place !== null && <svg className="trail__heading" viewBox="0 0 10 10"><path d="M2 1l6 4-6 4z" /></svg>}
			{place !== null && seat.load.length > 0 && <span className="trail__load">{seat.load.length}</span>}
			{remark && <SpeechBubble key={remark.number} remark={remark} />}
		</span>
	</span>;
}

/** The poses of an attack: which picture shows from when on. The last five are parts of one picture. */
const POSES = ["walk", "run", "gather", "launch", "reach", "stand"] as const;
const ATTACK_POSES: readonly (readonly [number, typeof POSES[number]])[] = [[ATTACK.stalk, "walk"], [ATTACK.sprint, "run"], [ATTACK.gather, "gather"], [ATTACK.launch, "launch"], [ATTACK.reach, "reach"], [ATTACK.down, "stand"]];
/** How the body moves over its spot: height, rotation and how much the weight presses it down. */
const ATTACK_BODY: readonly (readonly [number, number, number, number, string])[] = [
	[ATTACK.gather, 0, 0, 1, "ease-out"], [ATTACK.launch, 0, 2, 0.9, "cubic-bezier(0.2, 0.7, 0.5, 1)"], [ATTACK.reach, -34, 3, 1.03, "ease-in"], [0, -16, -7, 1, "ease-in"], [70, 0, -9, 0.86, "ease-out"], [ATTACK.down, 0, -3, 0.93, "ease-out"],
	// It shakes its head over the prey, in the snow.
	[230, 0, 3, 1, "ease-in-out"], [310, 0, -4, 0.97, "ease-in-out"], [400, 0, 3, 1, "ease-in-out"], [490, 0, -2, 0.98, "ease-in-out"], [620, 0, 0, 1, "linear"]
];
/** One of the pack: a hunter that stalks, sprints and pounces, or a watcher at the forest's edge. */
function TrailWolf({ wolf: { way, strike, gait, phase } }: { wolf: Wolf }): ReactElement {
	const ground = useRef<HTMLSpanElement>(null);
	const body = useRef<HTMLSpanElement>(null);
	useLayoutEffect(function () {
		const [start, end] = [way[0]!.ms, way.at(-1)!.ms];
		const timing = { delay: start, duration: end - start, fill: "both" } as const;
		const runs = [ground.current!.animate(way.map(({ ms, x, y, scale, shade }) => ({ offset: (ms - start) / (end - start), translate: `${x}px ${y}px`, scale, opacity: shade })), timing)];
		if (strike !== null) {
			const part = (ms: number): number => (strike + ms - start) / (end - start);
			const rest = { translate: "0 0", rotate: "0deg", scale: "1 1" };
			runs.push(body.current!.animate([{ offset: 0, ...rest }, ...ATTACK_BODY.map(([ms, height, angle, press, easing]) => ({ offset: part(ms), translate: `0 calc(${height}px * var(--near))`, rotate: `${angle}deg`, scale: `${2 - press} ${press}`, easing })), { offset: 1, ...rest }], timing));
			POSES.forEach(function (pose, index) {
				const frames = ATTACK_POSES.map(([ms, shown]) => ({ offset: part(ms), opacity: shown === pose ? 1 : 0, easing: "step-end" }));
				runs.push(body.current!.children[index]!.animate([...frames, { offset: 1, opacity: pose === "stand" ? 1 : 0, easing: "step-end" }], timing));
			});
		}
		return function () { runs.forEach(run => run.cancel()); };
	}, []);
	return <span ref={ground} className={`trail__wolf${strike === null ? " trail__wolf--far" : ""}`} style={{ "--gait": `${gait}ms`, "--phase": `${-gait * phase}ms`, "--sprint": `${(strike ?? 0) + ATTACK.sprint}ms` } as CSSProperties}>
		<i className="trail__wolf-shadow" />{strike !== null && <i className="trail__wolf-powder" />}
		<span ref={body} className="trail__wolf-body">{POSES.map(pose => <i key={pose} className={`trail__wolf-pose trail__wolf-pose--${pose}`} />)}</span>
	</span>;
}
/** The eyes that gleam among the trees before the attack: how far from the furthest prospector, how deep in the forest and how soon. */
const EYES = [[-85, 4, 150], [60, -8, 0], [140, 8, 500], [370, -4, 300]] as const;
function TrailEyes({ place }: { place: number }): ReactElement {
	return <>{EYES.map(([x, y, ms]) => <i key={x} className="trail__eyes" style={{ left: trailSpot(place).x + x, top: HORIZON + y, animationDelay: `${ms}ms` }} />)}</>;
}
/** The snow that the hit throws up, low and mostly the way the wolf goes: sideways, upwards, the size, and when each puff starts. */
const SPRAY = [
	[0, -26, 118, 0], [-38, -16, 124, 0], [34, -14, 110, 10], [-14, -58, 100, 10], [-70, -34, 112, 10],
	[-118, -20, 104, 30], [-176, -12, 84, 50], [-236, -6, 60, 90], [-96, -72, 84, 30], [-158, -56, 66, 60],
	[76, -8, 84, 30], [122, -2, 58, 60], [-52, -104, 56, 40], [-208, -38, 44, 80], [38, -62, 70, 30], [-128, -104, 36, 50], [-290, -14, 34, 110]
] as const;
function SnowSpray({ place }: { place: number }): ReactElement {
	return <span className="trail__snow-burst" style={{ ...at(trailSpot(place)), zIndex: 960 }}>{SPRAY.map(([x, y, size, ms], index) => <i key={index} style={{ "--x": `${x}px`, "--y": `${y}px`, "--size": size, width: size, animationDelay: `${ms}ms` } as CSSProperties} />)}</span>;
}

/** Draws the pools of light around the torches and the cabin's windows. The daylight itself is a filter on the land. */
function paintLight(canvas: HTMLCanvasElement, view: View, camera: Camera, left: number, torches: readonly Spot[], flicker: number): void {
	const pen = canvas.getContext("2d");
	if (!pen) { return; }
	const [width, height] = [Math.ceil(view.width * LIGHT_SCALE), Math.ceil(view.height * LIGHT_SCALE)];
	if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
	pen.clearRect(0, 0, width, height);
	const screen = toScreen(camera, view);
	const dark = darkness(left);
	function glow(x: number, y: number, reach: number, strength: number): void {
		const radius = reach * camera.zoom * LIGHT_SCALE;
		const [cx, cy] = [(screen.left + x * camera.zoom) * LIGHT_SCALE, (screen.top + y * camera.zoom) * LIGHT_SCALE];
		// Seen at a low angle, a round pool of light on the snow is flat.
		pen!.setTransform(1, 0, 0, 0.6, 0, cy * 0.4);
		const light = pen!.createRadialGradient(cx, cy, 0, cx, cy, radius);
		// The light divides the land's colour, so it carries no blue: the night snow already has it.
		light.addColorStop(0, `rgb(216 178 0 / ${strength})`);
		light.addColorStop(0.35, `rgb(206 152 0 / ${strength * 0.85})`);
		light.addColorStop(0.7, `rgb(176 96 0 / ${strength * 0.45})`);
		light.addColorStop(1, "rgb(150 60 0 / 0)");
		pen!.fillStyle = light;
		pen!.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
		pen!.setTransform(1, 0, 0, 1, 0, 0);
	}
	glow(CABIN.x + 60, CABIN.y - 40, 340, 0.8 * dark);
	torches.forEach((spot, index) => glow(spot.x, spot.y - 14, torchReach(left) * (1 + Math.sin(flicker * 2.3 + index * 1.9) * 0.05 + Math.sin(flicker * 5.1 + index) * 0.03), (left > 0 ? 1 : 0.3) * dark));
}

interface TrailProps { match: PublicMatch; walker: Stage["walker"]; /** The torches going out now; they go out in the hands of the one who burns them. */ burn: Stage["burn"]; wolves: Stage["wolves"]; lookOf: (seat: PublicSeat) => PlayerLook; mySeatId: string | undefined; reduced: boolean; /** Where the viewer's next roll can end. */ reach: ReadonlySet<number | null> }
/** The trail as a landscape that runs from the cabin on the left into the wild. The camera follows the prospectors until the viewer takes it over. */
export function Trail({ match, walker, burn, wolves, lookOf, mySeatId, reduced, reach }: TrailProps): ReactElement {
	const seats = match.seats.filter(seat => !seat.removed);
	function placeOf(seat: PublicSeat): number | null {
		const place = walker?.seatId === seat.id ? walker.place : seat.place;
		// Those whom the wolves caught are already at the cabin while they choose how their gold is buried.
		return match.turn.phase === "bury" || place !== null && wolves?.fled.includes(place) ? null : place;
	}
	const home = seats.filter(seat => placeOf(seat) === null);
	function spotOf(seat: PublicSeat): Spot { return standing(placeOf(seat), match.seats.indexOf(seat)); }
	const caught = caughtLately(match.log);
	const spaces = match.trail.length;
	const out = seats.filter(seat => placeOf(seat) !== null);
	/** Comments made before the trail came into view are not repeated. */
	const opened = useRef(match.log.at(-1)?.number ?? 0);
	const remarks = new Map(seats.map(seat => [seat.id, remarkOf(match.log, seat.id, spaces, opened.current)]));
	const speaker = seats.reduce<PublicSeat | null>((last, seat) => (remarks.get(seat.id)?.number ?? 0) > (last ? remarks.get(last.id)!.number : 0) ? seat : last, null);
	const spoken = speaker ? remarks.get(speaker.id)!.number : 0;
	const [heard, setHeard] = useState(0);
	useEffect(function () {
		const timer = window.setTimeout(() => setHeard(spoken), LISTEN_MS);
		return function () { clearTimeout(timer); };
	}, [spoken]);
	const turn = seats.find(seat => seat.id === (walker?.seatId ?? (speaker && spoken !== heard ? speaker.id : match.turn.seatId)));

	// The camera goes with the pack: to the one it reaches next, and then it waits until the last one is out of the snow.
	const hunted = wolves?.places.length ? [...wolves.places].sort((a, b) => b - a) : null;
	const attack = hunted && hunt(hunted);
	const watched = hunted ? wolves!.watched : turn ? placeOf(turn) : null;

	const scene = useRef<HTMLDivElement>(null);
	const light = useRef<HTMLCanvasElement>(null);
	const tint = useRef<SVGFEColorMatrixElement>(null);
	const shownPart = useRef<HTMLSpanElement>(null);
	const camera = useRef<Camera | null>(null);
	/** The camera the viewer has set by hand, or null while it follows the game. */
	const own = useRef<Camera | null>(null);
	const [following, setFollowing] = useState(true);
	const now = useRef({ places: [] as (number | null)[], active: null as number | null, hunted: false, torches: [] as { id: string; spot: Spot }[], left: 1, spaces, reduced });
	now.current = { places: seats.map(placeOf), active: watched, hunted: hunted !== null, torches: out.map(seat => ({ id: seat.id, spot: spotOf(seat) })), left: match.torches / match.fullTorches, spaces, reduced };

	function view(): View { return { width: scene.current?.clientWidth || 1, height: scene.current?.clientHeight || 1 }; }
	/** Pixels on the screen as pixels of the scene, which big screens zoom. */
	function local(pixels: number): number { return pixels / zoomOf(scene.current!); }
	function take(next: Camera): void { own.current = settle(next, view(), now.current.spaces); setFollowing(false); }
	function current(): Camera { return own.current ?? camera.current ?? { x: 0, zoom: 1 }; }
	function zoom(factor: number, pointer = view().width / 2): void { take(zoomAt(current(), factor, pointer, view(), now.current.spaces)); }

	useEffect(function () {
		const element = scene.current!;
		let frame = 0;
		let drawn = 0;
		let seen = "";
		let left = now.current.left;
		let speed = { x: 0, zoom: 0 };
		/** Where each torch's light is now, by seat. It travels with the torch from space to space. */
		let lights = new Map<string, Spot>();
		function draw(time: number): void {
			frame = requestAnimationFrame(draw);
			const size = view();
			const state = now.current;
			const target = own.current ? settle(own.current, size, state.spaces) : follow(state.places, state.active, size, state.spaces, state.hunted);
			const passed = Math.min(0.5, (time - drawn) / 1000);
			const still = state.reduced || !camera.current;
			const pace = own.current ? PACE.hand : PACE.game;
			const before = camera.current ?? target;
			function move(from: Glide, to: number): Glide { return still ? { at: to, speed: 0 } : glide(from, to, pace, passed); }
			const x = move({ at: before.x, speed: speed.x }, target.x);
			const zoomed = move({ at: Math.log(before.zoom), speed: speed.zoom }, Math.log(target.zoom));
			const next = { x: x.at, zoom: Math.exp(zoomed.at) };
			const nextLights = new Map(state.torches.map(function ({ id, spot }): [string, Spot] {
				const from = lights.get(id);
				const ease = still || !from ? 1 : 1 - Math.exp(-passed * PACE.light);
				return [id, from ? { ...spot, x: from.x + (spot.x - from.x) * ease, y: from.y + (spot.y - from.y) * ease } : spot];
			}));
			const nextLeft = Math.abs(state.left - left) < 0.002 || state.reduced ? state.left : left + (state.left - left) * Math.min(1, passed * 2.5);
			const key = [next.x.toFixed(1), next.zoom.toFixed(4), nextLeft.toFixed(3), size.width, size.height, [...nextLights.values()].map(spot => spot.x.toFixed(1)).join()].join("|");
			// A still scene only flickers, and with reduced motion it stands quite still.
			if (key === seen && (state.reduced || time - drawn < FLICKER_MS)) { return; }
			seen = key; drawn = time; camera.current = next; left = nextLeft; speed = { x: x.speed, zoom: zoomed.speed }; lights = nextLights;
			const { left: shift, top: y } = toScreen(next, size);
			const { day, night } = skies(left);
			const style = element.style;
			style.setProperty("--world", `translate(${shift}px, ${y}px) scale(${next.zoom})`);
			style.setProperty("--zoom", `${next.zoom}`);
			style.setProperty("--shift", `${-next.x * next.zoom}px`);
			style.setProperty("--horizon", `${y + HORIZON * next.zoom}px`);
			style.setProperty("--day", `${day}`);
			style.setProperty("--night", `${night}`);
			tint.current?.setAttribute("values", daylight(left).map((channel, row) => [0, 1, 2, 3, 4].map(column => column === row ? (channel / 255).toFixed(3) : 0).join(" ")).join(" ") + " 0 0 0 1 0");
			if (light.current) { paintLight(light.current, size, next, left, [...lights.values()], state.reduced ? 0 : time / 300); }
			const width = worldWidth(state.spaces);
			const from = Math.max(0, next.x - size.width / 2 / next.zoom) / width;
			const to = Math.min(1, (next.x + size.width / 2 / next.zoom) / width);
			if (shownPart.current) { shownPart.current.style.left = `${from * 100}%`; shownPart.current.style.width = `${(to - from) * 100}%`; }
		}
		frame = requestAnimationFrame(draw);
		return function () { cancelAnimationFrame(frame); };
	}, []);

	const pointers = useRef(new Map<number, number>());
	const dragging = useRef(false);
	useEffect(function () {
		const element = scene.current!;
		function wheel(event: WheelEvent): void {
			event.preventDefault();
			const box = element.getBoundingClientRect();
			if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) { const { x, zoom: scale } = current(); take({ x: x + local(event.deltaX) / scale, zoom: scale }); }
			else { zoom(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0016)), local(event.clientX - box.left)); }
		}
		// React's own wheel listeners are passive and could not stop the page from scrolling.
		element.addEventListener("wheel", wheel, { passive: false });
		return function () { element.removeEventListener("wheel", wheel); };
	}, []);
	function drag(event: React.PointerEvent): void {
		const held = pointers.current;
		const before = held.get(event.pointerId);
		if (before === undefined) { return; }
		const others = [...held].filter(([id]) => id !== event.pointerId);
		if (others.length > 0 || Math.abs(event.clientX - before) >= DRAG_SLOP) { dragging.current = true; }
		if (!dragging.current) { return; }
		held.set(event.pointerId, event.clientX);
		const { x, zoom: scale } = current();
		if (others.length === 0) { take({ x: x - local(event.clientX - before) / scale, zoom: scale }); }
		else {
			const still = others[0]![1];
			const left = scene.current!.getBoundingClientRect().left;
			zoom(Math.max(20, Math.abs(event.clientX - still)) / Math.max(20, Math.abs(before - still)), local((event.clientX + still) / 2 - left));
		}
	}
	function hold(event: React.PointerEvent): void {
		if (event.button !== 0) { return; }
		if (pointers.current.size === 0) { dragging.current = false; }
		pointers.current.set(event.pointerId, event.clientX);
		event.currentTarget.setPointerCapture(event.pointerId);
	}
	function release(event: React.PointerEvent): void { pointers.current.delete(event.pointerId); }

	return <div className="trail">
		<div ref={scene} className="trail__scene" onPointerDown={hold} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
			<div className="trail__picture" aria-hidden="true">
				<i className="trail__sky trail__sky--dusk" /><i className="trail__sky trail__sky--day" /><i className="trail__sky trail__sky--night" />
				<svg width="0" height="0"><filter id="kaamoskuume-daylight" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB"><feColorMatrix ref={tint} /></filter></svg>
				<div className="trail__land"><i className="trail__fells" /><i className="trail__ground" /><i className="trail__forest" />
					<div className="trail__world">
						<svg className="trail__path" width={worldWidth(spaces)} height="700">{["bank", "track", "prints"].map(part => <path key={part} className={`trail__${part}`} d={trailLine(spaces)} />)}</svg>
						<i className="trail__cabin" style={{ ...at({ ...CABIN, scale: 1 }), width: CABIN.width }} />
						{SCENERY.filter(({ spot }) => spot.x < worldWidth(spaces) + 400).map(({ kind, spot }, index) => <i key={index} className={`trail__prop trail__prop--${kind}`} style={at(spot)} />)}
						{match.trail.map(function (piece, place) {
							const spot = trailSpot(place);
							return <span key={place} className={`trail__hollow${piece ? "" : " trail__hollow--pit"}`} style={{ ...at(spot), zIndex: Math.round(spot.y) - 1 }}>
								{piece && <i className={`trail__gold trail__gold--${piece.length > 1 ? "stash" : piece[0]!}`} />}
							</span>;
						})}
					</div></div>
				<canvas ref={light} className="trail__light" />
			</div>
			<div className="trail__world trail__world--marks" role="list" aria-label={FI.table.trail}>
				<div className={`trail__home${reach.has(null) ? " trail__home--reach" : ""}`} role="listitem" style={at({ ...CABIN, scale: 1 })} aria-label={FI.table.cabinHolds(home.map(seat => seat.name))} />
				{match.trail.map(function (piece, place) {
					const digger = out.find(seat => placeOf(seat) === place);
					const who = digger ? `${digger.name}, ${digger.turned ? FI.table.homeward : FI.table.outward}` : "";
					const label = piece ? FI.piece(piece) : FI.table.pit;
					return <div key={place} role="listitem" className={`trail__space${reach.has(place) ? " trail__space--reach" : ""}`} style={at(trailSpot(place))} title={label} aria-label={FI.table.space(place + 1, label, who)}>
						{piece && (piece.length > 1 ? <StashDots levels={piece} /> : <Level level={piece[0]!} />)}
					</div>;
				})}
				{seats.map(seat => <TrailDigger key={seat.id} burnt={burn?.seatId === seat.id ? burn.burnt : 0} gear={match.gear} remark={hunted ? null : remarks.get(seat.id)!} seat={seat} look={lookOf(seat)} place={placeOf(seat)} spot={spotOf(seat)} active={seat.id === match.turn.seatId} mine={seat.id === mySeatId} caught={caught.has(seat.id)} lit={match.torches > 0} reduced={reduced} hit={attack?.strikes.find(strike => strike.place === seat.place)?.ms ?? null} />)}
				{hunted && <TrailEyes place={hunted[0]!} />}
				{attack?.pack.map((wolf, index) => <TrailWolf key={index} wolf={wolf} />)}
				{wolves?.struck.map(place => <SnowSpray key={place} place={place} />)}
			</div>
			<div className="trail__controls" onPointerDown={event => event.stopPropagation()}>
				{!following && <button type="button" className="button button--compact" onClick={function () { own.current = null; setFollowing(true); }}>{FI.table.followCamera}</button>}
				<button type="button" className="button button--compact" aria-label={FI.table.zoomOut} title={FI.table.zoomOut} onClick={() => zoom(1 / ZOOM_STEP)}>−</button>
				<button type="button" className="button button--compact" aria-label={FI.table.zoomIn} title={FI.table.zoomIn} onClick={() => zoom(ZOOM_STEP)}>+</button>
			</div>
		</div>
		{/* The whole trail in miniature: a click takes the camera there. */}
		<div className="trail__overview" style={{ "--spaces": spaces } as CSSProperties} aria-hidden="true" onClick={function (event) { const box = event.currentTarget.getBoundingClientRect(); take({ ...current(), x: (event.clientX - box.left) / box.width * worldWidth(spaces) }); }}>
			<span ref={shownPart} className="trail__shown" />
			{match.trail.map((piece, place) => <i key={place} className={`trail__dot trail__dot--${!piece ? "pit" : piece.length > 1 ? "stash" : piece[0]!}`} style={{ left: `${trailSpot(place).x / worldWidth(spaces) * 100}%` }} />)}
			{seats.map(seat => <b key={seat.id} className="trail__mini" style={{ left: `${spotOf(seat).x / worldWidth(spaces) * 100}%`, background: colourOf(lookOf(seat)) }} />)}
		</div>
	</div>;
}
