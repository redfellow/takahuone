// Turns logged events into Finnish lines for the journal and the turn panel.
import type { LoggedEvent } from "../rules/index";
import { FI } from "./strings.fi";

/** Turns log their events at a steady pace, so the number is scrambled; its plain remainder would pick the same line every time. */
function pick(lines: readonly string[], number: number): string { return lines[(Math.imul(number, 2654435761) >>> 16) % lines.length]!; }
function steps(event: Extract<LoggedEvent, { type: "roll" }>): string {
	return FI.table.rollSum(event.dice, event.gear ?? 0, event.load, Math.max(0, event.dice.reduce((sum, die) => sum + die, 0) + (event.gear ?? 0) - event.load));
}

/** What happened in one line, or null for events that the table shows by itself. */
export function describe(event: LoggedEvent, nameOf: (seatId: string) => string): string | null {
	switch (event.type) {
		case "expedition": return FI.events.expedition(event.expedition, event.gear ?? 0);
		case "roll": {
			if (event.path.length === 0) { return FI.events.stuck(nameOf(event.seatId), steps(event)); }
			return (event.turned ? FI.events.turnedRoll : FI.events.roll)(nameOf(event.seatId), steps(event));
		}
		case "home": return FI.events.home(nameOf(event.seatId), event.pieces);
		case "take": return FI.events.take(nameOf(event.seatId), FI.piece(event.levels));
		case "drop": return FI.events.drop(nameOf(event.seatId), FI.piece(event.levels));
		case "skip": return FI.events.skip(nameOf(event.seatId));
		case "removed": return FI.events.removed(nameOf(event.seatId));
		case "wolves": return FI.events.wolves(FI.names(event.seatIds.map(nameOf)));
		case "bury": return FI.events.bury(nameOf(event.seatId), event.pieces);
		case "results": return FI.events.results(event.expedition);
		case "turn": case "leave": case "end": return null;
	}
}

/** A journal line: like `describe`, and also the torches that each turn burnt. */
export function journalLine(event: LoggedEvent, nameOf: (seatId: string) => string): string | null {
	return event.type === "turn" && event.burnt > 0 ? FI.events.torches(nameOf(event.seatId), event.burnt, event.torches) : describe(event, nameOf);
}

/** The seats that the wolves caught and that have not had a turn since. */
export function caughtLately(log: readonly LoggedEvent[]): ReadonlySet<string> {
	const caught = new Set<string>();
	for (const event of log) {
		if (event.type === "wolves") { for (const seatId of event.seatIds) { caught.add(seatId); } }
		else if (event.type === "roll" || event.type === "skip") { caught.delete(event.seatId); }
	}
	return caught;
}

/** What the prospector mutters at that moment. Everyone hears the same line, because it follows from the event's number. */
export function saying(event: LoggedEvent, trailLength: number): string | null {
	const { sayings } = FI;
	switch (event.type) {
		case "take": return pick(event.levels.length > 1 ? sayings.takeStash : event.levels[0] === 1 ? sayings.takeSmall : event.levels[0] === 4 ? sayings.takeBig : sayings.take, event.number);
		case "drop": return pick(sayings.drop, event.number);
		case "home": return pick(event.pieces ? sayings.home : sayings.homeEmpty, event.number);
		case "wolves": return pick(sayings.wolves, event.number);
		case "roll": {
			if (event.path.length === 0) { return pick(sayings.stuck, event.number); }
			return event.path.at(-1) === trailLength - 1 && !event.turned ? pick(sayings.end, event.number) : null;
		}
		default: return null;
	}
}

/** A prospector's latest comment after the event numbered `since`, with the gold it is about when they just picked it up or put it down. */
export interface Remark { number: number; line: string; levels: readonly number[] | null }
export function remarkOf(log: readonly LoggedEvent[], seatId: string, trailLength: number, since: number): Remark | null {
	for (const event of log.toReversed()) {
		if (event.number <= since) { return null; }
		if (!("seatId" in event) || event.seatId !== seatId) { continue; }
		const line = saying(event, trailLength);
		if (line) { return { number: event.number, line, levels: event.type === "take" || event.type === "drop" ? event.levels : null }; }
	}
	return null;
}
