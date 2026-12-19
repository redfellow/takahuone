// Achievements for the end of a match. Some of them tell about lies that nobody caught, so they are worked out only when the match has ended.
import type { Match, Seat } from "./index";

/** What a seat has done over the whole match. The log forgets old events and never knows about unnoticed lies, so this is counted as it happens. It stays on the server. */
export interface Tally {
	plays: number; passes: number;
	/** Cards whose claim was wrong in the number, the suit or both. */
	lies: number;
	caught: number;
	/** Lied, but was challenged on the trait that happened to be true. */
	escapes: number;
	rightDoubts: number; wrongDoubts: number;
	/** The most cards won at once. */
	biggestPile: number;
	/** Took a trophy with a lie. */
	stolenTrophies: number;
	/** Was caught lying about the last card. */
	fumbles: number;
}
export const EMPTY_TALLY: Tally = { plays: 0, passes: 0, lies: 0, caught: 0, escapes: 0, rightDoubts: 0, wrongDoubts: 0, biggestPile: 0, stolenTrophies: 0, fumbles: 0 };

export type AwardKey = "liar" | "detective" | "paranoid" | "regular" | "jackpot" | "dawdler" | "hoarder" | "ghost" | "saint" | "thief" | "fumbler" | "escapist" | "gullible";
/** `count` is the figure that earned the award, when there is one to tell. */
export interface Award { key: AwardKey; seatIds: string[]; count?: number }

/** Cards a player must have played before a spotless record says anything about them. */
const ENOUGH_PLAYS = 5;

export function achievements(match: Match): Award[] {
	if (match.winnerSeatIds.length === 0) { return []; }
	const seats = match.seats.filter(seat => !seat.removed);
	const awards: Award[] = [];
	function tally(seat: Seat): Tally { return seat.tally ?? EMPTY_TALLY; }
	/** To the one who did the most, when they did enough and nobody did as much. */
	function most(key: AwardKey, figure: (seat: Seat) => number, least: number): void {
		const count = Math.max(...seats.map(figure));
		const leaders = seats.filter(seat => figure(seat) === count);
		if (count >= least && leaders.length === 1) { awards.push({ key, seatIds: [leaders[0]!.id], count }); }
	}
	/** To everyone who did it. */
	function each(key: AwardKey, did: (tally: Tally) => boolean): void {
		const seatIds = seats.filter(seat => did(tally(seat))).map(seat => seat.id);
		if (seatIds.length > 0) { awards.push({ key, seatIds }); }
	}

	most("liar", seat => tally(seat).lies, 5);
	most("detective", seat => tally(seat).rightDoubts, 3);
	most("paranoid", seat => tally(seat).wrongDoubts, 4);
	most("regular", seat => tally(seat).caught, 3);
	most("jackpot", seat => tally(seat).biggestPile, 7);
	each("thief", ({ stolenTrophies }) => stolenTrophies > 0);
	each("fumbler", ({ fumbles }) => fumbles > 0);
	each("ghost", ({ lies, caught }) => lies >= 4 && caught === 0);
	each("saint", ({ plays, lies }) => plays >= ENOUGH_PLAYS && lies === 0);
	each("escapist", ({ escapes }) => escapes >= 2);
	each("gullible", ({ plays, rightDoubts, wrongDoubts }) => plays >= ENOUGH_PLAYS && rightDoubts + wrongDoubts === 0);
	most("hoarder", seat => seat.hand.length, 12);
	most("dawdler", seat => tally(seat).passes, 5);
	return awards;
}
