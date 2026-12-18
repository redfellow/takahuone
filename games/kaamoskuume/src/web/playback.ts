import { useEffect, useRef, useState } from "react";
import type { LoggedEvent } from "../rules/index";
import type { PublicMatch } from "../rules/view";
import { hop, hunt, standing } from "./landscape";
import { play, type SoundName } from "./sound";

const ROLL_MS = 650;
const READ_MS = 400;
const TAKE_MS = 250;
/** The torches of a turn go out one after another, and then the last one's smoke hangs for a moment. */
export const BURN_MS = 260;
const SMOKE_MS = 550;
/** How long the warning stays when the attack itself is not played. */
export const WOLVES_MS = 2400;
/** The snow hides a caught prospector for a moment, and then they bolt home out of it. */
const SNOW_MS = 750;
const BOLT_MS = 700;
/** The night makes itself heard when the torches sink to these. */
const WINDY_TORCHES = 15;
const FEW_TORCHES = 5;
/** With more than this many actions waiting, the table jumps ahead instead of falling behind the match. */
const BACKLOG = 2;

/** Every action sends its own state, so a state with several rolls comes after a lost connection: its turns are long gone. */
function missedTurns(events: readonly LoggedEvent[]): boolean { return events.filter(event => event.type === "roll").length > 1; }

function placesIn(match: PublicMatch): Map<string, number | null> { return new Map(match.seats.map(seat => [seat.id, seat.place])); }

/** What is being played on top of the state the table shows. */
export interface Stage {
	/** The latest dice, and whether they are still tumbling. */
	roll: { dice: readonly number[]; rolling: boolean; key: number } | null;
	/** Where a moving prospector is now, in place of where the shown state has them. */
	walker: { seatId: string; place: number | null } | null;
	/** The torches that go out at the start of the turn just begun, while everyone watches. The shown state no longer counts them. */
	burn: { seatId: string; burnt: number } | null;
	/** The caught prospectors and the attack on the places where they stand: where the pack has pounced, and who has already fled. Without places only the warning is shown. */
	wolves: { seatIds: readonly string[]; places: readonly number[]; struck: readonly number[]; fled: readonly number[]; /** The place the camera stays at. */ watched: number | null } | null;
	/** The expedition whose results wait to be read. */
	results: number | null;
}
const EMPTY: Stage = { roll: null, walker: null, burn: null, wolves: null, results: null };

/**
 * Plays the events that arrive with each new state, then shows that state. What was there when the table opened is not replayed.
 * Reduced motion and a hidden tab skip the waiting but still show the dice, the wolves and the results.
 * After a lost connection only the latest dice and results are shown, so that the player can act at once.
 */
export function usePlayback(match: PublicMatch, reduced: boolean, mySeatId: string | undefined): { shown: PublicMatch; stage: Stage; closeResults: () => void } {
	const [shown, setShown] = useState(match);
	const [stage, setStage] = useState(EMPTY);
	const seen = useRef(match.log.at(-1)?.number ?? 0);
	const queue = useRef<{ match: PublicMatch; events: LoggedEvent[] }[]>([]);
	const playing = useRef(false);
	/** Whose burial order the table waits for, as last shown. */
	const burying = useRef(match.turn.phase === "bury" ? match.turn.seatId : null);
	/** Where everyone is after the events played so far, in the order of the shown state: the next state may already have the order of a new expedition. */
	const whereabouts = useRef(placesIn(match));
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
		function behind(): boolean { return queue.current.filter(frame => frame.events.length > 0).length > BACKLOG; }
		function still(): boolean { return settings.current.reduced || document.hidden || behind(); }
		function wait(ms: number): Promise<void> { return new Promise(function (done) { setTimeout(done, still() ? 0 : ms); }); }
		/** Actions that the table rushes through stay silent, so that their sounds do not pile up. */
		function sound(name: SoundName): void { if (!behind()) { play(name); } }
		async function playEvent(event: LoggedEvent, next: PublicMatch): Promise<void> {
			if (event.type === "roll") {
				whereabouts.current.set(event.seatId, event.path.length ? event.path.at(-1)! : event.from);
				sound("dice");
				if (!still()) { change({ roll: { dice: event.dice, rolling: true, key: event.number } }); await wait(ROLL_MS); }
				change({ roll: { dice: event.dice, rolling: false, key: event.number } });
				await wait(READ_MS);
				if (still()) { return; }
				const slot = [...whereabouts.current.keys()].indexOf(event.seatId);
				let before = event.from;
				for (const place of event.path) {
					change({ walker: { seatId: event.seatId, place } });
					await wait(hop(standing(before, slot), standing(place, slot)).ms);
					sound("step");
					before = place;
				}
			}
			else if (event.type === "take") { sound("gold"); await wait(TAKE_MS); }
			else if (event.type === "drop") { sound("drop"); await wait(TAKE_MS); }
			else if (event.type === "home") { sound("home"); }
			else if (event.type === "wolves") {
				sound("wolves");
				clearTimeout(wolvesTimer.current);
				const { seatIds } = event;
				const places = still() ? [] : seatIds.map(id => whereabouts.current.get(id) ?? null).filter(place => place !== null);
				const strikes = hunt(places).strikes;
				change({ wolves: { seatIds, places, struck: [], fled: [], watched: strikes[0]?.place ?? null } });
				let passed = 0;
				for (const ms of strikes.flatMap(strike => [strike.ms, strike.leave, strike.ms + SNOW_MS]).sort((a, b) => a - b)) {
					await wait(ms - passed);
					passed = ms;
					change({ wolves: {
						seatIds, places,
						struck: strikes.filter(strike => strike.ms <= ms).map(strike => strike.place),
						fled: strikes.filter(strike => strike.ms + SNOW_MS <= ms).map(strike => strike.place),
						watched: strikes.find(strike => strike.leave > ms)?.place ?? null
					} });
				}
				if (strikes.length) {
					await wait(BOLT_MS);
					// Everyone is at the cabin with empty hands before the results are read.
					if (alive.current) { setShown(current => ({ ...current, seats: current.seats.map(seat => ({ ...seat, place: null, load: [] })) })); }
					change({ walker: null, wolves: null });
				}
				else { wolvesTimer.current = window.setTimeout(() => change({ wolves: null }), WOLVES_MS); }
			}
			else if (event.type === "results") { change({ results: event.expedition }); }
			else if (event.type === "turn") {
				const before = event.torches + event.burnt;
				if (event.burnt > 0 && !still()) {
					setShown(next); change({ walker: null, burn: { seatId: event.seatId, burnt: event.burnt } });
					sound("burn");
					await wait(event.burnt * BURN_MS + SMOKE_MS);
				}
				if (before > FEW_TORCHES && event.torches <= FEW_TORCHES) { sound("farHowl"); }
				else if (before > WINDY_TORCHES && event.torches <= WINDY_TORCHES) { sound("wind"); }
				if (event.seatId === settings.current.mySeatId) { play("turn"); }
			}
			else if (event.type === "end") { change({ results: null }); }
		}
		/** Shows where the missed turns led without playing them. */
		function catchUp(events: readonly LoggedEvent[]): void {
			const roll = events.findLast(event => event.type === "roll");
			const results = events.findLast(event => event.type === "results");
			if (roll) { change({ roll: { dice: roll.dice, rolling: false, key: roll.number } }); }
			if (results) { change({ results: results.expedition }); }
			if (events.some(event => event.type === "end")) { change({ results: null }); }
		}
		/** Calls the player when the table starts to wait for them. */
		function call(next: PublicMatch, missed: boolean): void {
			const mine = next.endReason === null && next.turn.seatId === settings.current.mySeatId;
			const toBury = next.turn.phase === "bury" ? next.turn.seatId : null;
			if (mine && (missed || (toBury && toBury !== burying.current))) { play("turn"); }
			burying.current = toBury;
		}
		async function pump(): Promise<void> {
			playing.current = true;
			while (queue.current.length && alive.current) {
				const frame = queue.current.shift()!;
				const missed = missedTurns(frame.events);
				if (missed) { catchUp(frame.events); }
				else { for (const event of frame.events) { await playEvent(event, frame.match); if (!alive.current) { break; } } }
				if (!alive.current) { break; }
				// A match that was cut short has nothing to celebrate.
				if (frame.match.endReason === "finished" && frame.events.some(event => event.type === "end")) { play("win"); }
				call(frame.match, missed);
				whereabouts.current = placesIn(frame.match);
				setShown(frame.match); change({ walker: null, burn: null });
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
