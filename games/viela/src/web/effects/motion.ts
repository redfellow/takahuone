/** Web Animations for the board: pint hops and the passing-out spill. */

import { zoomOf } from "@takahuone/kit/web";
import type { Slip } from "../../rules/index";

/** How long the pints of a passed-out turn take to fall; the Sammuit! pop-up waits for them. */
export const SPILL_MS = 1150;

export function motionReduced(reduced: boolean): boolean { return reduced || matchMedia("(prefers-reduced-motion: reduce)").matches; }

/** Wobbles a passed-out pint, tips it over and slides it down its lane to the player's coaster, or off the bottom. */
export function spillPint(pint: HTMLElement, index: number, start = 0): Animation[] {
	const round = pint.parentElement!;
	const lane = round.parentElement!;
	const fallTo = Number(pint.dataset.fallTo);
	const rounds = Array.from(lane.children) as HTMLElement[];
	const target = fallTo > 0 ? lane.querySelector<HTMLElement>(`[data-round="${fallTo}"]`) : rounds.at(-1);
	const zoom = zoomOf(pint);
	function middle(element: HTMLElement): number { const rect = element.getBoundingClientRect(); return (rect.top + rect.height / 2) / zoom; }
	const drop = target ? middle(target) - middle(pint) + (fallTo > 0 ? 0 : round.getBoundingClientRect().height / zoom * 1.3) : 0;
	const side = index % 2 === 0 ? 1 : -1;
	const tipped = `rotate(${side * 100}deg)`;
	const timing = { duration: SPILL_MS, delay: start + index * 70, easing: "linear", fill: "both" } as const;
	const animations = [pint.animate([
		{ offset: 0, transform: "none" },
		{ offset: 0.1, transform: `rotate(${-side * 12}deg)` },
		{ offset: 0.2, transform: `rotate(${side * 10}deg)` },
		{ offset: 0.3, transform: `rotate(${-side * 6}deg)`, easing: "ease-in" },
		{ offset: 0.45, transform: `translateX(${side * 3}px) ${tipped}`, easing: "ease-in" },
		{ offset: 0.88, transform: `translate(${side * 3}px, ${drop}px) ${tipped}`, opacity: 1 },
		{ offset: 1, transform: `translate(${side * 3}px, ${drop}px) ${tipped}`, opacity: 0 }
	], timing)];
	const puddle = round.querySelector(".pub__spill");
	if (puddle) {
		animations.push(puddle.animate([
			{ offset: 0, opacity: 0, transform: "scale(0.2)" },
			{ offset: 0.4, opacity: 0, transform: "scale(0.2)" },
			{ offset: 0.55, opacity: 0.8, transform: "scale(1)" },
			{ offset: 1, opacity: 0, transform: "scale(1.15)" }
		], { ...timing, duration: SPILL_MS + 300 }));
	}
	return animations;
}

export const PINT_HOP_MS = 260;

export function animatePint(pint: HTMLElement): Animation[] {
	const steps = Number(pint.dataset.moveSteps);
	const destination = pint.parentElement!;
	const zoom = zoomOf(pint);
	const center = (rect: DOMRect): number => (rect.top + rect.height / 2) / zoom;
	const targetY = center(pint.getBoundingClientRect());
	const positions = [0];
	const landings = [destination];
	let round = destination;
	for (let step = 0; step < steps; step++) {
		const below = round.nextElementSibling;
		const current = round.getBoundingClientRect();
		const spacing = current.height / zoom + Number.parseFloat(getComputedStyle(round.parentElement!).rowGap);
		const from = below ? center(below.getBoundingClientRect()) - targetY : center(current) + spacing - targetY;
		positions.unshift(from);
		if (below instanceof HTMLElement) {
			round = below;
			if (step + 1 < steps) { landings.unshift(round); }
		}
	}
	const frames: Keyframe[] = [{ offset: 0, transform: `translateY(${positions[0]!}px)`, easing: "ease-out" }];
	for (let hop = 1; hop <= steps; hop++) {
		const y = positions[hop]!;
		frames.push(
			{ offset: (hop - 0.28) / steps, transform: `translateY(${y - 4}px) scale(1.08)`, easing: "ease-in" },
			{ offset: (hop - 0.12) / steps, transform: `translateY(${y}px)` },
			{ offset: hop / steps, transform: `translateY(${y}px)`, easing: "ease-out" },
		);
	}
	const animations = [pint.animate(frames, { duration: steps * PINT_HOP_MS })];
	landings.forEach(function (tile, index) {
		const flash = tile.querySelector(".pub__landing");
		if (flash) {
			animations.push(flash.animate([{ opacity: 0.85 }, { opacity: 0 }], {
				delay: (index + 0.88) * PINT_HOP_MS,
				duration: 145,
				easing: "ease-out",
			}));
		}
	});
	return animations;
}

/** Swings and lights a pub's last-call bell once the pint has hopped up to it. */
export function ringBell(bell: HTMLElement | null, delay: number): Animation[] {
	if (!bell) { return []; }
	const glow = "brightness(2.2) drop-shadow(0 0 6px #ffd27a)";
	return [bell.animate([
		{ transform: "rotate(0)", filter: "brightness(1)" },
		{ transform: "rotate(-28deg)", filter: glow },
		{ transform: "rotate(22deg)", filter: glow },
		{ transform: "rotate(-14deg)", filter: "brightness(1.6)" },
		{ transform: "rotate(7deg)", filter: "brightness(1.2)" },
		{ transform: "rotate(0)", filter: "brightness(1)" }
	], { duration: 950, delay, easing: "ease-out" })];
}

/** Each banked pint flips over into the player's coaster this long after the previous one. */
export const FLIP_STAGGER_MS = 90;
/** How long the whole taxi flip takes for `count` pints. */
export function flipDuration(count: number): number { return count ? (count - 1) * FLIP_STAGGER_MS + 390 : 0; }
/** Flips each banked pint over into the player's coaster, one pub after another. */
export function flipPints(board: HTMLElement, seatId: string): Animation[] {
	const animations: Animation[] = [];
	board.querySelectorAll<HTMLElement>(".pub__flip").forEach(function (ghost, index) {
		const delay = index * FLIP_STAGGER_MS;
		animations.push(ghost.animate([{ transform: "rotateY(0)", opacity: 1 }, { transform: "rotateY(90deg)", opacity: 1 }], { duration: 170, delay, easing: "ease-in", fill: "forwards" }));
		const coaster = ghost.parentElement?.querySelector<HTMLElement>(`.coaster[data-seat="${seatId}"]`);
		if (coaster) {
			// The individual rotate property keeps the coaster's own pile offset in its transform.
			animations.push(coaster.animate([{ rotate: "y 90deg" }, { rotate: "y 0deg" }], { duration: 220, delay: delay + 170, easing: "ease-out", fill: "backwards" }));
		}
	});
	return animations;
}

/** Sweeps the yellow light of a passing taxi across the board. */
export function sweepTaxi(sweep: HTMLElement | null): Animation[] {
	if (!sweep) { return []; }
	return [sweep.animate([
		{ opacity: 0, transform: "translateX(-60%) skewX(-18deg)" },
		{ opacity: 1, offset: 0.25 },
		{ opacity: 0, transform: "translateX(160%) skewX(-18deg)" }
	], { duration: 950, easing: "ease-in-out" })];
}

/** Spins the swept-off rivals' coasters off the board; returns the time they take. */
export const FLY_OFF_MS = 650;
export function flyOffCoasters(board: HTMLElement, delay: number): Animation[] {
	return Array.from(board.querySelectorAll<HTMLElement>(".coaster--flying")).map(function (coaster, index) {
		const side = index % 2 === 0 ? 1 : -1;
		return coaster.animate([
			{ translate: "0 0", rotate: "0deg", scale: "1", opacity: 1 },
			{ translate: `${side * (60 + index * 14)}px -140px`, rotate: `${side * 560}deg`, scale: "1.6", opacity: 0 }
		], { duration: FLY_OFF_MS, delay: delay + index * 60, easing: "cubic-bezier(0.3, 0, 0.6, 1)", fill: "both" });
	});
}

/** How long a new coaster takes to bounce off a taken round, and when in that time it hits the round below. */
export const SLIP_MS = 620;
export const SLIP_HIT_MS = 340;
/** Bounces the seat's new coasters off the taken rounds and lets them fall to the rounds below. A pint that slipped off the first round left no coaster to move. */
export function slipCoasters(board: HTMLElement, seatId: string, slips: readonly Slip[], delay: number): Animation[] {
	return slips.flatMap(function ({ pub, from }) {
		const lane = board.querySelector(`.pub--${pub} .pub__rounds`);
		const coaster = lane?.querySelector<HTMLElement>(`.coaster[data-seat="${seatId}"]`);
		const old = lane?.querySelector(`[data-round="${from}"]`);
		if (!coaster || !old) { return []; }
		const height = (coaster.parentElement!.getBoundingClientRect().top - old.getBoundingClientRect().top) / zoomOf(coaster);
		// The individual translate property keeps the coaster's own pile offset in its transform.
		return [coaster.animate([
			{ offset: 0, translate: `0 ${-height}px`, rotate: "0deg", easing: "ease-out" },
			{ offset: 0.25, translate: `0 ${-height - 10}px`, rotate: "-14deg", easing: "ease-in" },
			{ offset: SLIP_HIT_MS / SLIP_MS, translate: "0 0", rotate: "8deg", easing: "ease-out" },
			{ offset: 0.75, translate: "0 -5px", rotate: "-3deg", easing: "ease-in" },
			{ offset: 1, translate: "0 0", rotate: "0deg" }
		], { duration: SLIP_MS, delay, fill: "backwards" })];
	});
}

/** Rolls a claimed pub's shutter down with a springy bounce; the clip keeps it off the pub sign above. */
export function dropShutter(shutter: HTMLElement | null, delay: number): Animation[] {
	if (!shutter) { return []; }
	return [shutter.animate([
		{ offset: 0, clipPath: "inset(0 0 100% 0)" },
		{ offset: 0.62, clipPath: "inset(0 0 0 0)", easing: "ease-out" },
		{ offset: 0.78, clipPath: "inset(0 0 7% 0)", easing: "ease-in" },
		{ offset: 0.9, clipPath: "inset(0 0 0 0)", easing: "ease-out" },
		{ offset: 0.95, clipPath: "inset(0 0 2% 0)" },
		{ offset: 1, clipPath: "inset(0 0 0 0)" }
	], { duration: 750, delay, easing: "ease-in", fill: "backwards" })];
}

/** Throws the bottle caps in `container` outwards from its middle for a crowning. */
export function burstCaps(container: HTMLElement | null): Animation[] {
	if (!container) { return []; }
	return Array.from(container.querySelectorAll<HTMLElement>(".cap")).map(function (cap, index, caps) {
		const angle = (index / caps.length) * Math.PI * 2 + (index % 3) * 0.3;
		const reach = 140 + (index % 5) * 45;
		const x = Math.cos(angle) * reach;
		const y = Math.sin(angle) * reach * 0.8;
		return cap.animate([
			{ transform: "translate(-50%, -50%) rotate(0) scale(0.4)", opacity: 1 },
			{ transform: `translate(calc(-50% + ${x * 0.7}px), calc(-50% + ${y * 0.7 - 60}px)) rotate(${index * 97}deg) scale(1)`, opacity: 1, offset: 0.55 },
			{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y + 140}px)) rotate(${index * 160}deg) scale(0.9)`, opacity: 0 }
		], { duration: 1700, delay: (index % 4) * 40, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)", fill: "forwards" });
	});
}
