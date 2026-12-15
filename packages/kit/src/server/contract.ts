import type { z } from "zod";
import type { Person, Random } from "../index";
import type { SeatLimits } from "../protocol";

/** A match after something happened in it, and what the room should be told, if anything. */
export interface Step<Match> { match: Match; notice?: string }
export interface MatchSeat { id: string; personId: string; name: string; removed: boolean }
/** Who makes a lobby choice, and when. */
export interface ChoiceContext { personId: string; host: boolean; seated: readonly string[]; playing: boolean }
/** `unready` clears every ready mark and stops the countdown, because the people agreed to something else. */
export interface ChoiceResult { notice?: string; unready?: boolean }

/**
 * What a game gives the kit's server. The kit never looks inside `Match` or `Lobby`; it stores both as JSON and passes them back.
 * `Lobby` is the game's own state in a room: its settings and its players' looks. The kit hands the game a copy that it may change in place.
 * Refusals are thrown as `GameError` with a Finnish message.
 */
export interface GameServer<Match = unknown, Lobby = unknown, Action = unknown, Choice extends { kind: string } = { kind: string }> {
	readonly id: string;
	readonly seats: SeatLimits;
	readonly actionSchema: z.ZodType<Action>;
	readonly choiceSchema: z.ZodType<Choice>;
	/** Choices that concern only the sender. They are accepted from a stale state, because they mean the same whatever else changed. */
	readonly ownChoices: ReadonlySet<string>;
	/** What the footer says in a new room and after a match is cleared for the lobby. */
	readonly notices: { readonly welcome: string; readonly lobby: string };

	newLobby(): Lobby;
	/** Fills in what a room saved by an older version lacks. */
	restoreLobby(stored: Lobby): Lobby;
	/** Someone new joined; `members` and `seated` do not include them yet. */
	welcome(lobby: Lobby, personId: string, members: readonly string[], seated: readonly string[]): void;
	/** Someone sat down; `seated` includes them. */
	seat(lobby: Lobby, personId: string, members: readonly string[], seated: readonly string[]): void;
	leave(lobby: Lobby, personId: string): void;
	choose(lobby: Lobby, choice: Choice, context: ChoiceContext): ChoiceResult;
	/** Names what people agree to when they ready up. A ready mark made for another key is refused. */
	readyKey(lobby: Lobby): string;
	viewLobby(lobby: Lobby, viewer: ChoiceContext): unknown;

	start(id: string, people: readonly Person[], lobby: Lobby, random: Random, now: number): Step<Match>;
	apply(match: Match, seatId: string, action: Action, random: Random, now: number): Step<Match>;
	/** What `personId`, a player or a spectator, may know of the match. Nothing else of it leaves the server. */
	viewMatch(match: Match, personId: string): unknown;
	seatsOf(match: Match): readonly MatchSeat[];
	activeSeat(match: Match): MatchSeat;
	isEnded(match: Match): boolean;
	lastActionAt(match: Match): number;
	removeSeat(match: Match, seatId: string, now: number): Step<Match>;
	end(match: Match, now: number): Step<Match>;

	/** Optional: lets the host skip the turn of a player who is offline or idle. */
	skipTurn?(match: Match, now: number): Step<Match>;
	/** Optional: recognizes a room stored before rooms recorded their game, and returns the lobby state held in it. */
	adoptOldRoom?(stored: Readonly<Record<string, unknown>>): Lobby | null;
	/** Optional, development and tests only: `POST /api/test/<name>` turns its body into the room's next random numbers. */
	readonly testHook?: { readonly name: string; values(body: Readonly<Record<string, unknown>>): number[] };
}
