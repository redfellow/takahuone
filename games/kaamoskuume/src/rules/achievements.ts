// Achievements for the end of a match. They come from public facts: ended expeditions and a tally kept while playing.
import type { Match, Seat } from "./index";

/** What a seat has done over the whole match. The log forgets old events, so this is counted as it happens. */
export interface Tally {
	burnt: number; stuck: number; dropped: number;
	/** The most pieces carried at once. */
	heaviest: number;
	farEnd: boolean; emptyReturns: number; stashesHome: number;
	/** Came home on a turn that began without torches. */
	lastLight: boolean;
	/** Caught with gold within a few steps of the cabin. */
	atTheDoor: boolean;
}
export const EMPTY_TALLY: Tally = { burnt: 0, stuck: 0, dropped: 0, heaviest: 0, farEnd: false, emptyReturns: 0, stashesHome: 0, lastLight: false, atTheDoor: false };

export type AwardKey = "pyromaniac" | "donor" | "regular" | "mule" | "rooted" | "tourist" | "jackpot" | "gravel" | "robber" | "farEnd" | "coward" | "ballast" | "lastLight" | "atTheDoor" | "lateBloomer";
/** `count` is the figure that earned the award, when there is one to tell. */
export interface Award { key: AwardKey; seatIds: string[]; count?: number }

/** Spaces from the cabin that still count as being at its door. */
export const DOORSTEP = 3;

export function achievements(match: Match): Award[] {
	if (match.endReason !== "finished") { return []; }
	const seats = match.seats.filter(seat => !seat.removed);
	const awards: Award[] = [];
	function tally(seat: Seat): Tally { return seat.tally ?? EMPTY_TALLY; }
	function gold(seat: Seat): { level: number; value: number }[] { return seat.digger.banked.flat(); }
	function results(seat: Seat): { gold: readonly unknown[]; lost: number }[] { return match.results.flatMap(result => result.seats.filter(entry => entry.seatId === seat.id)); }
	/** To everyone who did it. */
	function each(key: AwardKey, did: (seat: Seat) => boolean): void {
		const seatIds = seats.filter(did).map(seat => seat.id);
		if (seatIds.length) { awards.push({ key, seatIds }); }
	}
	/** To the one who did the most, when they did enough and nobody did as much. */
	function most(key: AwardKey, figure: (seat: Seat) => number, least: number): void {
		const count = Math.max(...seats.map(figure));
		const leaders = seats.filter(seat => figure(seat) === count);
		if (count >= least && leaders.length === 1) { awards.push({ key, seatIds: [leaders[0]!.id], count }); }
	}
	function lost(seat: Seat): number { return results(seat).reduce((sum, entry) => sum + entry.lost, 0); }

	most("pyromaniac", seat => tally(seat).burnt, 12);
	most("donor", lost, 5);
	most("mule", seat => tally(seat).heaviest, 4);
	each("regular", seat => results(seat).length === match.rules.expeditions && results(seat).every(entry => entry.lost > 0));
	each("atTheDoor", seat => tally(seat).atTheDoor);
	each("lastLight", seat => tally(seat).lastLight);
	each("robber", seat => tally(seat).stashesHome > 0);
	each("jackpot", seat => gold(seat).some(piece => piece.value === Math.max(...match.rules.levels.flat())));
	each("gravel", seat => gold(seat).filter(piece => piece.value === 0).length >= 2);
	each("farEnd", seat => tally(seat).farEnd);
	each("rooted", seat => tally(seat).stuck >= 2);
	each("ballast", seat => tally(seat).dropped >= 3);
	each("tourist", seat => tally(seat).emptyReturns > 0);
	each("coward", seat => results(seat).length === match.rules.expeditions && results(seat).every(entry => entry.gold.length > 0));
	each("lateBloomer", seat => match.winnerSeatIds.includes(seat.id) && match.results.length > 1 && results(seat).at(-1)!.gold.length > 0 && results(seat).slice(0, -1).every(entry => entry.gold.length === 0));
	return awards;
}
