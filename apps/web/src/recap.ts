import { LOG_LIMIT, regulars, type Match } from "@viela/game";

/** One player's figures for the night, as the "Illan tilastot" recap shows them. */
export interface RecapRow {
	seatId: string; name: string; removed: boolean;
	regulars: number; passOuts: number; banked: number; mostRolls: number;
	titles: readonly RecapTitle[];
}
export type RecapTitle = "floor" | "rolls";
export interface Recap { rows: RecapRow[]; partial: boolean }

/** The seats holding the highest positive `value`, sharing the title on a tie. */
function leaders(rows: readonly Omit<RecapRow, "titles">[], value: (row: Omit<RecapRow, "titles">) => number): Set<string> {
	const best = Math.max(0, ...rows.map(value));
	return new Set(best > 0 ? rows.filter(row => value(row) === best).map(row => row.seatId) : []);
}

/** The night's recap from the match record every viewer receives, one row per seat in seat order. */
export function nightRecap(match: Match): Recap {
	const figures = match.seats.map(function (seat) {
		const turns = match.log.filter(entry => entry.seatId === seat.id);
		return {
			seatId: seat.id,
			name: seat.name,
			removed: seat.removed,
			regulars: regulars(match, seat.id).length,
			passOuts: turns.filter(entry => entry.end === "passed-out").length,
			banked: turns.filter(entry => entry.end === "taxi" || entry.end === "won")
				// A Pikakierros jump banks more rounds than steps; entries logged before `banked` existed count their steps.
				.reduce((sum, entry) => sum + (entry.banked ?? entry.rolls.reduce((rounds, roll) => rounds + (roll.chosen?.length ?? 0), 0)), 0),
			mostRolls: Math.max(0, ...turns.map(entry => entry.rolls.length)),
		};
	});
	const floor = leaders(figures, row => row.passOuts);
	const rolls = leaders(figures, row => row.mostRolls);
	return {
		rows: figures.map(row => ({ ...row, titles: [...(floor.has(row.seatId) ? ["floor"] as const : []), ...(rolls.has(row.seatId) ? ["rolls"] as const : [])] })),
		partial: match.log.length >= LOG_LIMIT,
	};
}
