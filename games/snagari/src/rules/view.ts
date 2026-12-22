// What one person may know. The view is built from parts that are safe to tell, never copied from the match, so a hidden card has no way in.
import { awards, type Award } from "./awards";
import type { Card, FoodId, Gull } from "./cards";
import { momentOf, pointsOf, standings, type EndReason, type LoggedEvent, type Match, type RoundResult, type Turn } from "./index";
import type { Order } from "./tally";

/** `card` is null when the viewer may not see it: their own, and for spectators everyone's. */
export interface SeenKitchenCard { seatId: string | null; card: Card | null }
export interface PublicSeat { id: string; personId: string; name: string; removed: boolean; scoldings: number[]; points: number }
export interface MatchView {
	id: string; startedAt: number; endedAt: number | null;
	seats: PublicSeat[]; menu: FoodId[]; round: number;
	/** Cards left in the deck. */
	left: number;
	kitchen: SeenKitchenCard[]; orders: Order[]; drawn: Card | null; gullsSeen: Gull[]; sellerId: string | null;
	/** Names the orders that a guess is about. */
	moment: string;
	/** The viewer's own guess. */
	guess: boolean | null;
	/** What the next scolding is worth. */
	nextPoints: number;
	turn: Turn; results: RoundResult[]; log: LoggedEvent[]; ranking: string[]; awards: Award[]; winnerSeatIds: string[]; endReason: EndReason | null;
}

export function viewFor(match: Match, personId: string): MatchView {
	const viewer = match.seats.find(seat => seat.personId === personId && !seat.removed);
	return {
		id: match.id, startedAt: match.startedAt, endedAt: match.endedAt,
		seats: match.seats.map(seat => ({ id: seat.id, personId: seat.personId, name: seat.name, removed: seat.removed, scoldings: [...seat.scoldings], points: pointsOf(seat) })),
		menu: [...match.menu], round: match.round, left: match.deck.length,
		// A spectator could be a player's second window, so spectators see only the card that lies open.
		kitchen: match.kitchen.map(({ seatId, card }) => ({ seatId, card: seatId === null || (viewer && seatId !== viewer.id) ? structuredClone(card) : null })),
		orders: structuredClone(match.orders), drawn: structuredClone(match.drawn), gullsSeen: [...match.gullsSeen], sellerId: match.sellerId,
		moment: momentOf(match), guess: viewer ? match.guesses[viewer.id] ?? null : null,
		nextPoints: match.results.length + 1, turn: { ...match.turn },
		results: structuredClone(match.results), log: structuredClone(match.log),
		ranking: match.endReason === "finished" ? standings(match).map(seat => seat.id) : [],
		awards: awards(match), winnerSeatIds: [...match.winnerSeatIds], endReason: match.endReason
	};
}
