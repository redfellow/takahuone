import { useEffect, useRef, useState } from "react";
import type { LoggedEvent } from "../rules/index";
import type { PublicMatch } from "../rules/view";
import { play } from "./sound";

const ROLL_MS = 650;
const READ_MS = 400;
export const STEP_MS = 210;
const TAKE_MS = 250;
export const WOLVES_MS = 2400;
/** The night makes itself heard when the torches sink to these. */
const WINDY_TORCHES = 15;
const FEW_TORCHES = 5;
/** With more than this many actions waiting, the table jumps ahead instead of falling behind the match. */
const BACKLOG = 2;

/** What is being played on top of the state the table shows. */
export interface Stage {
	/** The latest dice, and whether they are still tumbling. */
	roll: { dice: readonly number[]; rolling: boolean; key: number } | null;
	/** Where a moving prospector is now, in place of where the shown state has them. */
	walker: { seatId: string; place: number | null } | null;
	wolves: readonly string[] | null;
	/** The expedition whose results wait to be read. */
	results: number | null;
}
const EMPTY: Stage = { roll: null, walker: null, wolves: null, results: null };

/**
 * Plays the events that arrive with each new state, then shows that state. What was there when the table opened is not replayed.
 * Reduced motion and a hidden tab skip the waiting but still show the dice, the wolves and the results.
 */
export function usePlayback(match: PublicMatch, reduced: boolean, mySeatId: string | undefined): { shown: PublicMatch; stage: Stage; closeResults: () => void } {
	const [shown, setShown] = useState(match);
	const [stage, setStage] = useState(EMPTY);
	const seen = useRef(match.log.at(-1)?.number ?? 0);
	const queue = useRef<{ match: PublicMatch; events: LoggedEvent[] }[]>([]);
	const playing = useRef(false);
	const alive = useRef(true);
	const settings = useRef({ reduced, mySeatId });
	settings.current = { reduced, mySeatId };
	const wolvesTimer = useRef<number | undefined>(undefined);
	useEffect(function () {
		alive.current = true;
		return function () { alive.current = false; clearTimeout(wolvesTimer.current); };
	}, []);
	useEffect(function () {
		function change(next: Partial<Stage>): void { if (alive.current) { setStage(current => ({ ...current, ...next })); } }
		function still(): boolean { return settings.current.reduced || document.hidden || queue.current.length > BACKLOG; }
		function wait(ms: number): Promise<void> { return new Promise(function (done) { setTimeout(done, still() ? 0 : ms); }); }
		async function playEvent(event: LoggedEvent): Promise<void> {
			if (event.type === "roll") {
				play("dice");
				if (!still()) { change({ roll: { dice: event.dice, rolling: true, key: event.number } }); await wait(ROLL_MS); }
				change({ roll: { dice: event.dice, rolling: false, key: event.number } });
				await wait(READ_MS);
				if (still()) { return; }
				for (const place of event.path) {
					change({ walker: { seatId: event.seatId, place } });
					play("step");
					await wait(STEP_MS);
				}
			}
			else if (event.type === "take") { play("gold"); await wait(TAKE_MS); }
			else if (event.type === "drop") { play("drop"); await wait(TAKE_MS); }
			else if (event.type === "home") { play("home"); }
			else if (event.type === "wolves") {
				play("howl");
				change({ wolves: event.seatIds });
				clearTimeout(wolvesTimer.current);
				wolvesTimer.current = window.setTimeout(() => change({ wolves: null }), WOLVES_MS);
				await wait(WOLVES_MS);
			}
			else if (event.type === "results") { change({ results: event.expedition }); }
			else if (event.type === "turn") {
				const before = event.torches + event.burnt;
				if (before > FEW_TORCHES && event.torches <= FEW_TORCHES) { play("distantHowl"); }
				else if (before > WINDY_TORCHES && event.torches <= WINDY_TORCHES) { play("wind"); }
				if (event.seatId === settings.current.mySeatId) { play("turn"); }
			}
			else if (event.type === "end") { change({ results: null }); play("win"); }
		}
		async function pump(): Promise<void> {
			playing.current = true;
			while (queue.current.length && alive.current) {
				const frame = queue.current.shift()!;
				for (const event of frame.events) { await playEvent(event); if (!alive.current) { break; } }
				if (alive.current) { setShown(frame.match); change({ walker: null }); }
			}
			playing.current = false;
		}
		const events = match.log.filter(event => event.number > seen.current);
		seen.current = match.log.at(-1)?.number ?? seen.current;
		queue.current.push({ match, events });
		if (!playing.current) { void pump(); }
	}, [match]);
	return { shown, stage, closeResults: () => setStage(current => ({ ...current, results: null })) };
}
