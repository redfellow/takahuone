// Estimates that a careful player could make from the public table. The computers use them, and so does the advice on a player's turn.
import { walk, weightOf } from "./index";
import type { PublicMatch, PublicSeat } from "./view";

/** The fewest and the most steps a roll gives with `pieces` to carry. */
export function stepRange(view: PublicMatch, pieces: number): [number, number] {
	const load = weightOf(pieces, view.pocket);
	return [Math.max(0, view.rollRange[0] - load), Math.max(0, view.rollRange[1] - load)];
}
/** Expected turns home from `place` with `pieces` to carry. */
export function turnsHome(view: PublicMatch, place: number, pieces: number): number {
	const average = (view.rollRange[0] + view.rollRange[1]) / 2;
	return (place + 1) / Math.max(0.5, average - weightOf(pieces, view.pocket));
}
/** The torches that everyone still out burns in a round, if `taker` picks up one more piece. */
export function burnPerRound(view: PublicMatch, taker?: string): number {
	return view.seats.reduce((sum, seat) => sum + (seat.removed || seat.back ? 0 : weightOf(seat.load.length + (seat.id === taker ? 1 : 0), view.pocket)), 0);
}
/** How many rounds the torches last when everyone still out carries what they do now, and `taker` one more piece. */
export function roundsLeft(view: PublicMatch, taker?: string): number {
	const burn = burnPerRound(view, taker);
	return burn > 0 ? view.torches / burn : Infinity;
}
/** The spaces the next roll can end on, one entry per roll. The cabin is null. */
export function landings(view: PublicMatch, seat: PublicSeat, homewards: boolean): (number | null)[] {
	const taken = new Set(view.seats.filter(other => other.id !== seat.id && !other.removed && other.place !== null).map(other => other.place!));
	const [least, most] = stepRange(view, seat.load.length);
	const ends = Array.from({ length: most - least + 1 }, (_, index) => walk(seat.place, least + index, homewards, taken, view.trail.length).at(-1));
	return [...new Set(ends.map(end => end === undefined ? seat.place : end))];
}
export interface Forecast { distance: number; turns: number; rounds: number; late: boolean }
/** Whether a prospector on the trail can expect to be home before the torches run out, if they head there now. */
export function forecast(view: PublicMatch, seat: PublicSeat): Forecast | null {
	if (seat.place === null) { return null; }
	const turns = Math.ceil(turnsHome(view, seat.place, seat.load.length));
	// The turn under way counts too: it is played even when its torches were the last ones.
	const rounds = roundsLeft(view) + 1;
	return { distance: seat.place + 1, turns, rounds: Math.floor(rounds), late: turns > rounds };
}
