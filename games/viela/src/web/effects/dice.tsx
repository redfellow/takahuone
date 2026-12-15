import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { diceStage, PERSPECTIVE, type DiePose, type DiceStage } from "./dice-gl";

/** A roll being thrown onto the bar top over the board. */
export interface Thrown { key: number; dice: readonly number[]; risky: boolean; passedOut: boolean }

/** The throw plays at 0.9 of its first tuning's speed, which read best in play. */
const PACE = 1 / 0.9;
/** How long one die flies and bounces before it rests. */
export const THROW_MS = Math.round(1000 * PACE);
/** How much longer the last die tumbles when the roll could pass the player out. */
export const SUSPENSE_MS = Math.round(1000 * PACE);
/** Each die leaves the hand a little after the previous one. */
export const DIE_STAGGER_MS = Math.round(70 * PACE);
/** The settled dice travel into the option buttons in this time. */
export const FLY_MS = 320;
/** A pause between the dice settling and flying, so the faces can be read. */
export const READ_MS = 140;
/** A roll is risky, and the last die keeps tumbling, from this chance of passing out. */
export const RISKY_CHANCE = 0.2;
/** Share of a die's flight at which it first hits the bar top. */
const FIRST_IMPACT = 0.4;

/** When each die first hits the bar top, and when the last one rests, in ms from the throw. */
export function throwTimings(thrown: Pick<Thrown, "dice" | "risky">): { impacts: number[]; settle: number } {
	const impacts = thrown.dice.map((_, index) => Math.round(index * DIE_STAGGER_MS + FIRST_IMPACT * THROW_MS));
	const settle = (thrown.dice.length - 1) * DIE_STAGGER_MS + THROW_MS + (thrown.risky ? SUSPENSE_MS : 0);
	return { impacts, settle };
}

/** A small seeded generator so a throw's path is stable while it plays. */
function seeded(seed: number): () => number {
	let state = seed >>> 0 || 1;
	return function () {
		state = (state + 0x6d2b79f5) >>> 0;
		let value = state;
		value = Math.imul(value ^ (value >>> 15), value | 1);
		value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

/** The cube rotation that shows `face` towards the viewer; faces sit as in the CSS (1 front, 6 back, 2 right, 5 left, 3 top, 4 bottom). */
const FACE_ROTATION: Readonly<Record<number, readonly [number, number]>> = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };

function cubeTransform(x: number, y: number, z: number): string { return `rotateZ(${z}deg) rotateX(${x}deg) rotateY(${y}deg)`; }

/** The bar top's perspective in px; a die lifted by `lift` px looks this much bigger: P / (P - lift). */
function liftFor(scale: number): number { return PERSPECTIVE * (1 - 1 / scale); }

/** A CSS-style cubic-bezier timing function. */
function bezier(x1: number, y1: number, x2: number, y2: number): (time: number) => number {
	function at(share: number, one: number, two: number): number { return 3 * one * share * (1 - share) ** 2 + 3 * two * share ** 2 * (1 - share) + share ** 3; }
	return function (time: number): number {
		if (time <= 0) { return 0; }
		if (time >= 1) { return 1; }
		let low = 0;
		let high = 1;
		let share = time;
		for (let step = 0; step < 24; step++) {
			share = (low + high) / 2;
			if (at(share, x1, x2) < time) { low = share; }
			else { high = share; }
		}
		return at(share, y1, y2);
	};
}

const GLIDE = [0.22, 0.62, 0.32, 1] as const;
const SPIN = [0.2, 0.55, 0.3, 1] as const;
const SUSPENSE_SPIN = [0.15, 0.55, 0.25, 1] as const;
const FALL = [0.5, 0, 0.9, 0.5] as const;
const RISE = [0.1, 0.5, 0.5, 1] as const;
/** The height of a die over its flight: falls onto the bar top, bounces twice and rests. */
const HOPS: readonly { offset: number; scale: number; easing: readonly [number, number, number, number] | null }[] = [
	{ offset: 0, scale: 1.7, easing: [0.5, 0, 0.9, 0.6] },
	{ offset: FIRST_IMPACT, scale: 1, easing: RISE },
	{ offset: 0.58, scale: 1.2, easing: FALL },
	{ offset: 0.74, scale: 1, easing: RISE },
	{ offset: 0.84, scale: 1.05, easing: FALL },
	{ offset: 0.93, scale: 1, easing: null },
	{ offset: 1, scale: 1, easing: null }
];
const timing = { glide: bezier(...GLIDE), spin: bezier(...SPIN), suspense: bezier(...SUSPENSE_SPIN), hops: HOPS.map(hop => hop.easing ? bezier(...hop.easing) : null) };

/** Everything about one die's flight, decided once per throw. */
interface Flight { value: number; delay: number; duration: number; suspense: boolean; startX: number; startY: number; restX: number; restY: number; faceX: number; faceY: number; finalZ: number; spinX: number; spinY: number }

/** Plans every die's flight across a tray of `width` × `height` px with dice `size` px wide; positions are die centres. */
function planThrow(thrown: Thrown, width: number, height: number, size: number): Flight[] {
	const random = seeded(thrown.key * 7919 + thrown.dice.reduce((sum, die, index) => sum + die * (index + 3), 0));
	const fromLeft = random() < 0.5;
	return thrown.dice.map(function (value, index) {
		const suspense = thrown.risky && index === thrown.dice.length - 1;
		const [faceX, faceY] = FACE_ROTATION[value] ?? [0, 0];
		// The first die thrown travels furthest, so no die crosses another's path.
		const slot = fromLeft ? thrown.dice.length - 1 - index : index;
		const restX = width / 2 + (slot - 1.5) * size * 1.55 + (random() - 0.5) * size * 0.5;
		const restY = height * 0.58 + (random() - 0.5) * size * 0.9;
		// A die rolling right turns its top to the right: the spin follows the direction of travel.
		const roll = fromLeft ? 1 : -1;
		return {
			value, suspense, faceX, faceY, restX, restY,
			delay: index * DIE_STAGGER_MS,
			duration: THROW_MS + (suspense ? SUSPENSE_MS : 0),
			startX: fromLeft ? -size * 2 - (thrown.dice.length - 1 - slot) * size * 1.2 : width + size * 2 + slot * size * 1.2,
			startY: restY - height * (0.22 + random() * 0.12),
			finalZ: (random() - 0.5) * 36,
			spinX: (random() < 0.5 ? -1 : 1) * (90 + random() * 90),
			spinY: roll * ((suspense ? 1080 : 630) + random() * 90)
		};
	});
}

/** Where a die is `elapsed` ms after the throw. */
function poseAt(flight: Flight, elapsed: number): DiePose {
	const time = Math.max(0, Math.min(1, (elapsed - flight.delay) / THROW_MS));
	const glide = timing.glide(time);
	let lift = 0;
	for (let index = 0; index < HOPS.length - 1; index++) {
		const from = HOPS[index]!;
		const to = HOPS[index + 1]!;
		if (time <= to.offset) {
			const eased = (timing.hops[index] ?? (share => share))((time - from.offset) / (to.offset - from.offset));
			lift = liftFor(from.scale) + (liftFor(to.scale) - liftFor(from.scale)) * eased;
			break;
		}
	}
	const spinTime = Math.max(0, Math.min(1, (elapsed - flight.delay) / flight.duration));
	const left = 1 - (flight.suspense ? timing.suspense : timing.spin)(spinTime);
	return {
		x: flight.startX + (flight.restX - flight.startX) * glide,
		y: flight.startY + (flight.restY - flight.startY) * glide,
		lift,
		rotateX: flight.faceX - left * flight.spinX,
		rotateY: flight.faceY - left * flight.spinY,
		rotateZ: flight.finalZ + left * 160
	};
}

/** Where every die of a throw comes to rest. */
export function settledPoses(thrown: Thrown, width: number, height: number, size: number): DiePose[] {
	return planThrow(thrown, width, height, size).map(flight => poseAt(flight, flight.delay + flight.duration));
}

function cubicBezier(points: readonly number[]): string { return `cubic-bezier(${points.join(", ")})`; }

/** Starts the CSS throw of every die in `tray`, for browsers without WebGL2; returns the animations so they can be cancelled. */
function throwCssDice(tray: HTMLElement, flights: readonly Flight[], size: number): Animation[] {
	const dice = Array.from(tray.querySelectorAll<HTMLElement>(".tray__die"));
	const animations: Animation[] = [];
	dice.forEach(function (die, index) {
		const flight = flights[index];
		if (!flight) { return; }
		const base = { duration: THROW_MS, delay: flight.delay, fill: "both" } as const;
		animations.push(die.animate([
			{ transform: `translate3d(${flight.startX - size / 2}px, ${flight.startY - size / 2}px, 0)` },
			{ transform: `translate3d(${flight.restX - size / 2}px, ${flight.restY - size / 2}px, 0)` }
		], { ...base, easing: cubicBezier(GLIDE) }));
		const hop = die.querySelector<HTMLElement>(".tray__hop");
		if (hop) {
			animations.push(hop.animate(HOPS.map(step => ({ offset: step.offset, transform: `translateZ(${liftFor(step.scale)}px)`, easing: step.easing ? cubicBezier(step.easing) : "linear" })), base));
		}
		const cube = die.querySelector<HTMLElement>(".cube");
		if (!cube) { return; }
		animations.push(cube.animate([
			{ transform: cubeTransform(flight.faceX - flight.spinX, flight.faceY - flight.spinY, flight.finalZ + 160) },
			{ transform: cubeTransform(flight.faceX, flight.faceY, flight.finalZ) }
		], { ...base, duration: flight.duration, easing: cubicBezier(flight.suspense ? SUSPENSE_SPIN : SPIN) }));
	});
	return animations;
}

/** Plays the throw on the shared WebGL stage; returns a function that stops it. */
function throwGlDice(tray: HTMLElement, stage: DiceStage, flights: readonly Flight[], size: number): () => void {
	const width = tray.clientWidth;
	const height = tray.clientHeight;
	tray.prepend(stage.canvas);
	stage.resize(width, height);
	// The settled dice stay as invisible boxes where they appear, so flyDice knows where to fly from.
	const rested = size * PERSPECTIVE / (PERSPECTIVE - size);
	tray.querySelectorAll<HTMLElement>(".tray__die").forEach(function (die, index) {
		const flight = flights[index];
		if (!flight) { return; }
		const grow = PERSPECTIVE / (PERSPECTIVE - size);
		const x = width / 2 + (flight.restX - width / 2) * grow;
		const y = height / 2 + (flight.restY - height / 2) * grow;
		Object.assign(die.style, { width: `${rested}px`, height: `${rested}px`, transform: `translate(${x - rested / 2}px, ${y - rested / 2}px)` });
	});
	const end = Math.max(...flights.map(flight => flight.delay + flight.duration));
	const start = performance.now();
	let frame = 0;
	function render(now: number): void {
		const elapsed = now - start;
		stage.draw(width, height, size, flights.map(flight => ({ ...poseAt(flight, elapsed), value: flight.value })));
		if (elapsed < end) { frame = requestAnimationFrame(render); }
	}
	render(start);
	return function () {
		cancelAnimationFrame(frame);
		stage.canvas.remove();
	};
}

/** Four dice thrown onto the bar top over the board, settling on the rolled faces: WebGL where it works, CSS cubes otherwise. */
export function DiceTray({ thrown, leaving }: { thrown: Thrown; leaving: boolean }): ReactElement {
	const tray = useRef<HTMLDivElement>(null);
	const [flat, setFlat] = useState(false);
	useLayoutEffect(function () {
		const element = tray.current!;
		const size = element.querySelector<HTMLElement>(".tray__die")?.offsetWidth || 40;
		const flights = planThrow(thrown, element.clientWidth, element.clientHeight, size);
		const stage = diceStage();
		if (stage) { return throwGlDice(element, stage, flights, size); }
		setFlat(true);
		const animations = throwCssDice(element, flights, size);
		return function () { animations.forEach(animation => animation.cancel()); };
	}, [thrown]);
	return <div ref={tray} className={`tray${leaving ? " tray--leaving" : ""}${flat ? " tray--css" : ""}`} aria-hidden="true">
		{thrown.dice.map((value, index) => <span key={index} className={`tray__die${thrown.risky && index === thrown.dice.length - 1 ? " tray__die--suspense" : ""}`} data-die-index={index} data-value={value}>
			<span className="tray__hop">
				<span className="cube">
					<span className="cube__core cube__core--x" />
					<span className="cube__core cube__core--y" />
					<span className="cube__core cube__core--z" />
					{[1, 6, 2, 5, 3, 4].map(face => <span key={face} className={`cube__face cube__face--${face} die--${face}`} />)}
				</span>
			</span>
		</span>)}
	</div>;
}

/** Flies each settled tray die into every option slot that holds it; returns the flights so they can be awaited. */
export function flyDice(tray: HTMLElement | null, options: HTMLElement | null): Animation[] {
	if (!tray || !options) { return []; }
	// Measure every target before inserting flyers. Reading layout after each insertion forces a new layout.
	const deliveries = Array.from(tray.querySelectorAll<HTMLElement>(".tray__die")).flatMap(function (die) {
		const from = die.querySelector(".cube")!.getBoundingClientRect();
		const slots = options.querySelectorAll<HTMLElement>(`.die[data-die-index="${die.dataset.dieIndex}"]`);
		return Array.from(slots, (slot, order) => ({ from, to: slot.getBoundingClientRect(), value: die.dataset.value, order }));
	});
	const fragment = document.createDocumentFragment();
	const flyers = deliveries.map(function ({ from, to, value, order }) {
		const flyer = document.createElement("span");
		flyer.className = `die die--${value} die-flyer`;
		flyer.setAttribute("aria-hidden", "true");
		Object.assign(flyer.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
		fragment.append(flyer);
		return { flyer, from, to, order };
	});
	// Inside the game's own element, where its styles apply.
	(tray.closest(".viela") ?? document.body).append(fragment);
	return flyers.map(function ({ flyer, from, to, order }) {
		const flight = flyer.animate([
			{ transform: "none" },
			{ transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})` }
		], { duration: FLY_MS - 60, delay: Math.min(order, 5) * 12, easing: "cubic-bezier(0.5, 0, 0.3, 1)", fill: "forwards" });
		void flight.finished.then(() => flyer.remove(), () => flyer.remove());
		return flight;
	});
}
