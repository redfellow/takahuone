import { useEffect, useRef, useState, type ReactElement } from "react";

/** How long the light of one call lasts. */
const FLASH_MS = 1600;
/** How long a player may sit still on their turn before they are called again, how often after that, and how many times at most. */
const FIRST_REMINDER_MS = 12_000;
const REMINDER_MS = 15_000;
const REMINDERS = 4;
/** What tells that the player is there: after any of these the wait starts over. */
const SIGNS_OF_LIFE = ["pointerdown", "pointermove", "keydown", "wheel", "touchmove"] as const;

interface TurnCallProps {
	/** Whether the match waits for the viewer. */
	mine: boolean;
	/** Whether the table already shows it: the call waits until the previous player's turn has been played out. */
	ready?: boolean;
	/** Plays the game's own sound for a turn. `reminder` is false for the call that opens the turn. */
	ring: (reminder: boolean) => void;
}
/** Wakes the player whose turn begins with a flash over the whole window and a sound, and calls again if they do not stir. Nobody else notices. */
export function TurnCall({ mine, ready = true, ring }: TurnCallProps): ReactElement | null {
	const [calls, setCalls] = useState(0);
	const [lit, setLit] = useState(false);
	const called = useRef(false);
	const latestRing = useRef(ring);
	latestRing.current = ring;
	useEffect(function () {
		if (!mine) { called.current = false; setLit(false); return undefined; }
		if (!ready) { return undefined; }
		function call(reminder: boolean): void { setCalls(count => count + 1); setLit(true); latestRing.current(reminder); }
		if (!called.current) { called.current = true; call(false); }
		let timer = 0;
		let reminders = 0;
		function remind(): void {
			call(true);
			reminders++;
			wait(REMINDER_MS);
		}
		function wait(ms: number): void {
			clearTimeout(timer);
			if (reminders < REMINDERS) { timer = window.setTimeout(remind, ms); }
		}
		function stir(event: Event): void {
			// A browser may report a move when only the page under a resting pointer has changed.
			if (event.type === "pointermove" && event instanceof PointerEvent && event.movementX === 0 && event.movementY === 0) { return; }
			wait(FIRST_REMINDER_MS);
		}
		wait(FIRST_REMINDER_MS);
		for (const sign of SIGNS_OF_LIFE) { window.addEventListener(sign, stir, { passive: true }); }
		return function () {
			clearTimeout(timer);
			for (const sign of SIGNS_OF_LIFE) { window.removeEventListener(sign, stir); }
		};
	}, [mine, ready]);
	useEffect(function () {
		if (!lit) { return undefined; }
		const timer = window.setTimeout(() => setLit(false), FLASH_MS);
		return function () { clearTimeout(timer); };
	}, [lit, calls]);
	return lit ? <div key={calls} className="turn-call" aria-hidden="true" /> : null;
}
