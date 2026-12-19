// What each person may know. The view is built from public facts and the viewer's own hand, never copied from the match, so a hidden card has no way in.
import { achievements, type Award } from "./achievements";
import { scoreOf, type Card, type Claim, type EndReason, type LoggedEvent, type Match, type Mode, type Turn } from "./index";

export interface PublicSeat { id: string; personId: string; name: string; removed: boolean; cards: number; won: number; trophies: number; score: number }
export interface MatchView {
	id: string; startedAt: number; endedAt: number | null; mode: Mode;
	seats: PublicSeat[];
	/** The viewer's own cards; empty for spectators. */
	hand: Card[];
	/** The claims in the pile, the latest last. What the cards really are stays on the server. */
	pile: { seatId: string; claim: Claim }[];
	settled: boolean; lastCard: { waiting: string[] } | null;
	/** Cards left before the stove goes out, and how many there were at first. */
	deck: number; fullDeck: number;
	/** Trophies that nobody has taken yet, and how many one player needs to win outright. */
	trophiesLeft: number; trophiesToWin: number;
	turn: Turn; pauseMs: number; log: LoggedEvent[]; winnerSeatIds: string[]; endReason: EndReason | null;
	/** Empty until the match has ended, because they tell about lies that nobody caught. */
	awards: Award[];
}

const ORDER = ["birch", "tar", "eucalyptus", "any", null];
function inOrder(a: Card, b: Card): number { return ORDER.indexOf(a.suit) - ORDER.indexOf(b.suit) || Number(a.rank) - Number(b.rank) || a.id - b.id; }

export function viewFor(match: Match, personId: string): MatchView {
	const own = match.seats.find(seat => seat.personId === personId && !seat.removed);
	return {
		id: match.id, startedAt: match.startedAt, endedAt: match.endedAt, mode: match.mode,
		seats: match.seats.map(({ id, personId: owner, name, removed, hand, won, trophies }) => ({ id, personId: owner, name, removed, cards: hand.length, won, trophies, score: scoreOf({ won, trophies }, hand.length, match.rules) })),
		hand: structuredClone(own?.hand ?? []).sort(inOrder),
		pile: match.pile.map(({ seatId, claim }) => ({ seatId, claim: { ...claim } })),
		settled: match.settled, lastCard: structuredClone(match.lastCard),
		deck: match.deck.length, fullDeck: match.fullDeck,
		trophiesLeft: match.rules.trophies - match.seats.reduce((sum, seat) => sum + seat.trophies, 0), trophiesToWin: match.rules.trophiesToWin,
		turn: { ...match.turn }, pauseMs: match.rules.pauseMs, log: structuredClone(match.log), winnerSeatIds: [...match.winnerSeatIds], endReason: match.endReason,
		awards: achievements(match)
	};
}
