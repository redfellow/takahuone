import { LOG_LIMIT, PINTS_PER_TURN, regulars, type Match } from "../rules/index";

/** One player's figures for the night, as the "Illan tilastot" recap shows them. */
export interface RecapRow {
	seatId: string; name: string; removed: boolean;
	regulars: number; passOuts: number; banked: number; mostRolls: number;
}
export type RecapAward = { recipients: RecapRow[] } & (
	{ title: RecapTitle; count: number } | { title: "slowDrinker" | "chugger"; durationMs: number }
);
export interface Recap { rows: RecapRow[]; awards: RecapAward[]; partial: boolean }

const AWARD_METRICS = [
	["floor", "passOuts", 1],
	["rolls", "mostRolls", 1],
	["banked", "banked", 1],
	["quickTaxi", "quickTaxis", 1],
	["pubTour", "fullTours", 1],
	["houseCollector", "mostClaimed", 2],
	["comeback", "comebacks", 1],
] as const;
export type RecapTitle = typeof AWARD_METRICS[number][0];

function tempoAwards(log: Match["log"], rows: RecapRow[]): RecapAward[] {
	type TimedTurn = { durationMs: number; recipient: RecapRow };
	let slowest: TimedTurn | undefined;
	let fastest: TimedTurn | undefined;
	for (const { end, durationMs, seatId } of log) {
		if (end === "skipped" || end === "removed" || durationMs === undefined || !Number.isFinite(durationMs) || durationMs < 0) { continue; }
		const recipient = rows.find(row => row.seatId === seatId);
		if (!recipient) { continue; }
		if (durationMs >= 120_000 && (!slowest || durationMs > slowest.durationMs)) { slowest = { durationMs, recipient }; }
		if (durationMs < 20_000 && (!fastest || durationMs < fastest.durationMs)) { fastest = { durationMs, recipient }; }
	}
	const awards: RecapAward[] = [];
	if (slowest) { awards.push({ title: "slowDrinker", durationMs: slowest.durationMs, recipients: [slowest.recipient] }); }
	if (fastest) { awards.push({ title: "chugger", durationMs: fastest.durationMs, recipients: [fastest.recipient] }); }
	return awards;
}

/** The night's recap from the match record every viewer receives, one row per seat in seat order. */
export function nightRecap(match: Match): Recap {
	const figures = match.seats.map(function (seat) {
		const turns = match.log.filter(entry => entry.seatId === seat.id);
		const bankedTurns = turns.filter(entry => entry.end === "taxi" || entry.end === "won");
		return {
			seatId: seat.id,
			name: seat.name,
			removed: seat.removed,
			regulars: regulars(match, seat.id).length,
			passOuts: turns.filter(entry => entry.end === "passed-out").length,
			banked: bankedTurns
				// A Pikakierros jump banks more rounds than steps; entries logged before `banked` existed count their steps.
				.reduce((sum, entry) => sum + (entry.banked ?? entry.rolls.reduce((rounds, roll) => rounds + (roll.chosen?.length ?? 0), 0)), 0),
			mostRolls: Math.max(0, ...turns.map(entry => entry.rolls.length)),
			quickTaxis: bankedTurns.filter(entry => entry.end === "taxi" && entry.rolls.length === 1).length,
			fullTours: turns.filter(entry => new Set(entry.rolls.flatMap(roll => roll.chosen ?? [])).size === PINTS_PER_TURN).length,
			mostClaimed: Math.max(0, ...bankedTurns.map(entry => entry.claimed.length)),
			comebacks: turns.filter((entry, index) => (entry.end === "taxi" || entry.end === "won") && turns[index - 1]?.end === "passed-out").length,
		};
	});
	return {
		rows: figures,
		awards: [...AWARD_METRICS.flatMap(function ([title, field, minimum]) {
			const count = Math.max(0, ...figures.map(row => row[field]));
			return count >= minimum ? [{ title, count, recipients: figures.filter(row => row[field] === count) }] : [];
		}), ...tempoAwards(match.log, figures)],
		partial: match.log.length >= LOG_LIMIT,
	};
}
