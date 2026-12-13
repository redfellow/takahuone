import { activeSeat, applyAction, createMatch, endMatch, isEnded, removeSeat, skipTurn, type GameAction, type GameMode, type Match, type Person, type Random } from "@viela/game";

/** The only surface the room host uses to drive a match. */
export interface GameAdapter {
	start: (id: string, people: readonly Person[], random: Random, now: number, mode: GameMode) => Match;
	apply: (match: Match, seatId: string, action: GameAction, random: Random, now: number) => Match;
	activeSeat: (match: Match) => { id: string; personId: string };
	isEnded: (match: Match) => boolean;
	lastActionAt: (match: Match) => number;
	skipTurn: (match: Match, now: number) => Match;
	removeSeat: (match: Match, seatId: string, now: number) => Match;
	end: (match: Match, now: number) => Match;
}

export const gameAdapter: GameAdapter = {
	start: createMatch,
	apply: applyAction,
	activeSeat,
	isEnded,
	lastActionAt: match => match.turn.lastActionAt,
	skipTurn,
	removeSeat,
	end: endMatch
};
