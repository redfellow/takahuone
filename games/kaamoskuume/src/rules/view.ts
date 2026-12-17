// What players and spectators may know. The view is built from public facts, never copied from the match, so a hidden value has no way in.
import { achievements, type Award } from "./achievements";
import { gearOf, standings, type EndReason, type ExpeditionResult, type Gold, type LoggedEvent, type Match, type Piece, type Turn } from "./index";

/** A piece as everyone sees it: the levels of its gold. */
export type PublicPiece = number[];
export interface PublicSeat {
	id: string; personId: string; name: string; removed: boolean;
	place: number | null; turned: boolean; back: boolean; load: PublicPiece[];
	/** Levels of the gold brought back on the expedition under way. */
	safe: number[];
	/** Gold from ended expeditions, with its values. */
	gold: Gold[]; score: number;
}
export interface PublicMatch {
	id: string; startedAt: number; endedAt: number | null;
	expedition: number; expeditions: number; torches: number; fullTorches: number;
	/** The least and the most steps of a roll without a load: the dice and the gear together. */
	rollRange: [number, number];
	/** The steps that the gear of this expedition adds to each roll. */
	gear: number;
	/** How many pieces are carried for free. */
	pocket: number;
	trail: (PublicPiece | null)[];
	/** Stashes laid so far while the caught players bury their gold. */
	buried: PublicPiece[]; stashSize: number;
	seats: PublicSeat[]; turn: Turn;
	/** The torches are out, and the wolves come after this turn. */
	lastTurn: boolean;
	results: ExpeditionResult[]; log: LoggedEvent[];
	/** Seats in final order once the match has finished. */
	ranking: string[]; awards: Award[]; winnerSeatIds: string[]; endReason: EndReason | null;
}

function levels(piece: Piece): PublicPiece { return piece.map(gold => gold.level); }

export function publicView(match: Match): PublicMatch {
	const ended = match.results.length;
	const gear = gearOf(match);
	return {
		id: match.id, startedAt: match.startedAt, endedAt: match.endedAt,
		expedition: match.expedition, expeditions: match.rules.expeditions, torches: match.torches, fullTorches: match.rules.torches,
		rollRange: [Math.min(...match.rules.dieFaces) * match.rules.dice + gear, Math.max(...match.rules.dieFaces) * match.rules.dice + gear],
		gear, pocket: match.rules.pocket ?? 0,
		trail: match.trail.map(space => space && levels(space)),
		buried: match.ending?.buried.map(levels) ?? [], stashSize: match.rules.stashSize,
		seats: match.seats.map(function ({ id, personId, name, removed, digger }) {
			const gold = digger.banked.slice(0, ended).flat();
			return {
				id, personId, name, removed, place: digger.place, turned: digger.turned, back: digger.back, load: digger.load.map(levels),
				safe: levels(digger.banked.slice(ended).flat()), gold: structuredClone(gold), score: gold.reduce((sum, piece) => sum + piece.value, 0)
			};
		}),
		turn: { ...match.turn }, lastTurn: match.torches === 0 && match.ending === null && match.endReason === null,
		results: structuredClone(match.results), log: structuredClone(match.log),
		ranking: match.endReason === "finished" ? standings(match).map(entry => entry.seat.id) : [],
		awards: achievements(match),
		winnerSeatIds: [...match.winnerSeatIds], endReason: match.endReason
	};
}
