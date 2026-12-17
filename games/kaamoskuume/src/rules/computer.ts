// Computer prospectors. They decide from the public view, so hidden values are out of their reach.
import { roundsLeft, turnsHome } from "./forecast";
import type { GameAction } from "./index";
import type { PublicMatch, PublicSeat } from "./view";

function hash(text: string): number {
	let value = 2166136261;
	for (const character of text) { value = Math.imul(value ^ character.charCodeAt(0), 16777619); }
	return value >>> 0;
}
/** How many pieces this computer hopes to carry home, from 2 to 4; it stays the same for an expedition. */
export function daring(view: PublicMatch, seat: PublicSeat): number { return 2 + hash(`${view.id}:${view.expedition}:${seat.id}`) % 3; }

export function chooseAction(view: PublicMatch, seatId: string): GameAction {
	const seat = view.seats.find(candidate => candidate.id === seatId)!;
	const { place, load, turned } = seat;
	const target = daring(view, seat);
	if (view.turn.phase === "bury") { return { type: "bury", order: load.map((_, index) => index) }; }
	if (view.turn.phase === "roll") {
		if (place === null || turned) { return { type: "roll", turnBack: false }; }
		const atEnd = view.trail.slice(place + 1).every((_, index) => view.seats.some(other => other.id !== seatId && other.place === place + 1 + index));
		return { type: "roll", turnBack: atEnd || load.length >= target || roundsLeft(view) < turnsHome(view, place, load.length) + 0.5 };
	}
	const here = place === null ? null : view.trail[place] ?? null;
	if (place === null) { return { type: "leave" }; }
	if (here) {
		const worthwhile = turned || here.length > 1 || place >= 4 * target - 4;
		const affordable = load.length < target + (turned ? 1 : 0) && roundsLeft(view, seatId) > turnsHome(view, place, load.length + 1) * 0.8;
		return { type: worthwhile && affordable ? "take" : "leave" };
	}
	if (load.length > 1 && roundsLeft(view) < turnsHome(view, place, load.length)) {
		const worth = load.map(piece => piece.reduce((sum, level) => sum + level, 0));
		return { type: "drop", piece: worth.indexOf(Math.min(...worth)) };
	}
	return { type: "leave" };
}
