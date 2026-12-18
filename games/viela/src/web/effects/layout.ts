import { useLayoutEffect, type RefObject } from "react";
import { zoomOf } from "@takahuone/kit/web";

/** Phone widths stack the table and keep the turn panel stuck to the bottom of the screen; a phone held sideways puts the turn panel beside the board. Both size the board in CSS. */
export const PHONE_QUERY = "(max-width: 840px), (orientation: landscape) and (max-height: 500px)";
const ROUNDS_TALL = 13;
const MIN_ROUND = 16;
const MAX_ROUND = 64;

/** The rounds' height, in multiples of `step`, that makes the board and turn controls end at the bottom of the window. */
export function fittedRound(current: number, slack: number, step = 1): number {
	return Math.max(MIN_ROUND, Math.min(MAX_ROUND, Math.floor((current + slack / ROUNDS_TALL) / step) * step));
}

function fit(table: HTMLElement, controls: HTMLElement): void {
	if (matchMedia(PHONE_QUERY).matches) {
		// The phone board shrinks against the turn panel, so no round hides behind it while choosing.
		table.style.removeProperty("--round-height");
		table.style.setProperty("--controls-height", `${Math.ceil(controls.getBoundingClientRect().height)}px`);
		return;
	}
	table.style.removeProperty("--controls-height");
	const round = table.querySelector(".pub__round");
	if (!round) { return; }
	const zoom = zoomOf(table);
	// A zoomed table has no whole pixels to keep, and whole steps would leave a wider gap under it.
	const step = zoom > 1 ? 0.5 : 1;
	for (let pass = 0; pass < 2; pass++) {
		const current = round.getBoundingClientRect().height / zoom;
		const footer = document.querySelector(".app__footer")?.getBoundingClientRect().height ?? 0;
		const padding = Number.parseFloat(getComputedStyle(table).paddingBottom) || 0;
		const slack = innerHeight - (controls.getBoundingClientRect().bottom + scrollY + padding * zoom + footer);
		const next = fittedRound(current, slack / zoom, step);
		if (Math.abs(next - current) < step) { return; }
		table.style.setProperty("--round-height", `${next}px`);
	}
}

/** Sizes the board's rounds from the measured window space, on desktop and on phones. */
export function useBoardFit(table: RefObject<HTMLElement | null>, controls: RefObject<HTMLElement | null>): void {
	useLayoutEffect(function () {
		const tableElement = table.current;
		const controlsElement = controls.current;
		if (!tableElement || !controlsElement) { return undefined; }
		let frame = 0;
		function refit(): void {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => fit(tableElement!, controlsElement!));
		}
		fit(tableElement, controlsElement);
		const observer = new ResizeObserver(refit);
		observer.observe(controlsElement);
		observer.observe(tableElement);
		const board = tableElement.querySelector(".board");
		if (board) { observer.observe(board); }
		addEventListener("resize", refit);
		return function () { cancelAnimationFrame(frame); observer.disconnect(); removeEventListener("resize", refit); };
	}, [table, controls]);
}

/** On a phone, brings the board or the match celebration into view. */
export function showSectionOnPhone(section: HTMLElement | null): void {
	if (!section || !matchMedia(PHONE_QUERY).matches) { return; }
	section.scrollIntoView({ block: "start", behavior: "instant" });
}

/** On a phone, centres pop-ups on the turn panel where it stands on screen now. */
export function placeOutcomeOnPhone(table: HTMLElement | null, controls: HTMLElement | null): void {
	if (!table || !controls || !matchMedia(PHONE_QUERY).matches) { return; }
	const panel = controls.getBoundingClientRect();
	table.style.setProperty("--outcome-top", `${Math.round(panel.top + panel.height / 2)}px`);
	table.style.setProperty("--outcome-left", `${Math.round(panel.left + panel.width / 2)}px`);
	table.style.setProperty("--outcome-height", `${Math.floor(panel.height)}px`);
	table.style.setProperty("--outcome-width", `${Math.floor(panel.width - 16)}px`);
}
