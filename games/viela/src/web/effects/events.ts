import { useLayoutEffect, useRef } from "react";
import { passOutChance, ROUNDS, roundsRisen, type Match, type Pints, type Slip, type TurnLogEntry } from "../../rules/index";

/** A rival's coaster that a claimed pub sweeps off the board. */
export interface RivalCoaster { seatId: string; round: number }

/** Something that just happened at the table, derived from two successive match views. */
export type TableEvent =
	| { type: "rollAgain"; seatId: string }
	| { type: "roll"; seatId: string; dice: readonly number[]; risk: number; again: boolean; passedOut: boolean }
	| { type: "move"; seatId: string; steps: Readonly<Record<number, number>>; lastCall: readonly number[] }
	| { type: "taxi"; seatId: string; pints: Pints }
	| { type: "slip"; seatId: string; slips: readonly Slip[] }
	| { type: "passOut"; seatId: string; pints: Pints; entry: TurnLogEntry }
	| { type: "claim"; seatId: string; pub: number; rivals: readonly RivalCoaster[] }
	| { type: "crown"; seatId: string }
	| { type: "turnEnd"; entry: TurnLogEntry }
	| { type: "turnStart"; seatId: string };

/** Identifies the latest log entry, so a log trimmed at its limit still shows a new entry. */
function logKey(match: Match): string {
	const entry = match.log.at(-1);
	return entry ? `${match.log.length}|${entry.seatId}|${entry.end}|${entry.rolls.map(roll => roll.dice.join("")).join(",")}` : "";
}

function rivalsIn(match: Match, pub: number, seatId: string): RivalCoaster[] {
	const coasters = match.pubs[pub]?.coasters ?? {};
	return Object.entries(coasters)
		.filter((entry): entry is [string, number] => entry[0] !== seatId && entry[1] !== undefined)
		.map(([rival, round]) => ({ seatId: rival, round }));
}

function endedTurnEvents(previous: Match, next: Match, entry: TurnLogEntry): TableEvent[] {
	const events: TableEvent[] = [];
	const before = previous.turn;
	const seatId = entry.seatId;
	const sameTurn = before.seatId === seatId;
	const pints = sameTurn ? before.pints : {};
	if (entry.end === "passed-out") {
		const roll = entry.rolls.at(-1);
		if (roll && sameTurn && entry.rolls.length > before.rolls.length) {
			const again = entry.rolls.length > 1;
			if (again) { events.push({ type: "rollAgain", seatId }); }
			events.push({ type: "roll", seatId, dice: roll.dice, risk: passOutChance(previous), again, passedOut: true });
		}
		events.push({ type: "passOut", seatId, pints, entry });
	}
	else if (entry.end === "taxi" || entry.end === "won") {
		events.push({ type: "taxi", seatId, pints });
		if (entry.slipped?.length) { events.push({ type: "slip", seatId, slips: entry.slipped }); }
		for (const pub of entry.claimed) { events.push({ type: "claim", seatId, pub, rivals: rivalsIn(previous, pub, seatId) }); }
		if (entry.end === "won") { events.push({ type: "crown", seatId }); }
	}
	events.push({ type: "turnEnd", entry });
	if (next.endReason === null) { events.push({ type: "turnStart", seatId: next.turn.seatId }); }
	return events;
}

/** The table events between two views of the same match, in the order they happened. */
export function tableEvents(previous: Match, next: Match): TableEvent[] {
	if (logKey(previous) !== logKey(next)) { return endedTurnEvents(previous, next, next.log.at(-1)!); }
	const before = previous.turn;
	const after = next.turn;
	if (before.seatId !== after.seatId) { return next.endReason === null ? [{ type: "turnStart", seatId: after.seatId }] : []; }
	if (after.rolls.length > before.rolls.length) {
		const again = after.rolls.length > 1;
		const roll: TableEvent = { type: "roll", seatId: after.seatId, dice: after.rolls.at(-1)!.dice, risk: passOutChance(previous), again, passedOut: false };
		return again ? [{ type: "rollAgain", seatId: after.seatId }, roll] : [roll];
	}
	const chosen = after.rolls.at(-1)?.chosen;
	if (after.rolls.length === before.rolls.length && chosen?.length && !before.rolls.at(-1)?.chosen?.length) {
		const steps: Record<number, number> = {};
		for (const pub of chosen) { steps[pub] = roundsRisen(after.rolls.at(-1)!, pub); }
		const lastCall = Object.keys(steps).map(Number).filter(pub => after.pints[pub] === ROUNDS[pub as 2]);
		return [{ type: "move", seatId: after.seatId, steps, lastCall }];
	}
	return [];
}

/** Calls `handler` after each committed render whose match differs from the last one, never on the first render. */
export function useTableEvents(game: Match, handler: (events: TableEvent[]) => void): void {
	const previous = useRef(game);
	const latest = useRef(handler);
	latest.current = handler;
	useLayoutEffect(function () {
		const before = previous.current;
		previous.current = game;
		if (before === game) { return; }
		const events = tableEvents(before, game);
		if (events.length) { latest.current(events); }
	}, [game]);
}
