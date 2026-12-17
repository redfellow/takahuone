// Estimates that a careful player could make from the public table. The computers use them, and so does the advice on a player's turn.
import { walk } from "./index";
import type { PublicMatch, PublicSeat } from "./view";

const AVERAGE_ROLL = 4;

/** The fewest and the most steps a roll gives with `pieces` to carry. */
export function stepRange(view: PublicMatch, pieces: number): [number, number] { return [Math.max(0, view.rollRange[0] - pieces), Math.max(0, view.rollRange[1] - pieces)]; }
/** Expected turns home from `place` with `pieces` to carry. */
export function turnsHome(place: number, pieces: number): number { return (place + 1) / Math.max(0.5, AVERAGE_ROLL - pieces); }
/** How many rounds the torches last when everyone still out carries what they do now, and this player `extra` more. */
export function roundsLeft(view: PublicMatch, extra = 0): number {
	const burn = view.seats.reduce((sum, seat) => sum + (seat.removed || seat.back ? 0 : seat.load.length), extra);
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
	const turns = Math.ceil(turnsHome(seat.place, seat.load.length));
	// The turn under way counts too: it is played even when its torches were the last ones.
	const rounds = roundsLeft(view) + 1;
	return { distance: seat.place + 1, turns, rounds: Math.floor(rounds), late: turns > rounds };
}
