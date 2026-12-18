import type { z } from "zod";
import type { Person, Random } from "../index";
import type { MatchOutcome, SeatLimits } from "../protocol";

/** A match after something happened in it, and what the room should be told, if anything. */
export interface Step<Match> { match: Match; notice?: string }
export interface ProfileLook { readonly builtin?: string; readonly coasterId?: string }
export interface MatchSeat { id: string; personId: string; name: string; removed: boolean }
export interface MatchResult {
	readonly matchId: string;
	readonly endedAt: number;
	readonly participants: readonly { readonly personId: string; readonly name: string; readonly outcome: MatchOutcome }[];
}
export type SeatRemoval<Match> =
	| (Step<Match> & { kind: "removed" | "ended" })
	| { kind: "waiting"; notice?: string };
/** Who makes a lobby choice, and when. `coasterId` is the person's own uploaded coaster, when they are signed in and have one. */
export interface ChoiceContext { personId: string; host: boolean; seated: readonly string[]; playing: boolean; countdownAt: number | null; coasterId?: string }
/** `unready` clears every ready mark and stops the countdown, because the people agreed to something else. */
export interface ChoiceResult<Match = unknown> { notice?: string; unready?: boolean; match?: Match }

/**
 * What a game gives the kit's server. The kit never looks inside `Match` or `Lobby`; it stores both as JSON and passes them back.
 * `Lobby` is the game's own state in a room: its settings and its players' looks. The kit hands the game a copy that it may change in place.
 * Match operations return a new value when they change state; they do not mutate the supplied match.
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
	welcome(lobby: Lobby, personId: string, members: readonly string[], seated: readonly string[], profileLook?: ProfileLook): void;
	/** Someone sat down; `seated` includes them. */
	seat(lobby: Lobby, personId: string, members: readonly string[], seated: readonly string[]): void;
	leave(lobby: Lobby, personId: string): void;
	choose(lobby: Lobby, choice: Choice, context: ChoiceContext, match: Match | null): ChoiceResult<Match>;
	/** Names what people agree to when they ready up. A ready mark made for another key is refused. */
	readyKey(lobby: Lobby): string;
	viewLobby(lobby: Lobby, viewer: ChoiceContext): unknown;
	/** Appearance shared with visitors who have not joined. Do not include member or match data. */
	publicAppearance?(lobby: Lobby): unknown;

	start(id: string, people: readonly Person[], lobby: Lobby, random: Random, now: number): Step<Match>;
	apply(match: Match, seatId: string, action: Action, random: Random, now: number): Step<Match>;
	/** What `personId`, a player or a spectator, may know of the match. Nothing else of it leaves the server. */
	viewMatch(match: Match, personId: string): unknown;
	seatsOf(match: Match): readonly MatchSeat[];
	/** The seat required to act; other seats may still have optional actions. */
	activeSeat(match: Match): MatchSeat;
	isEnded(match: Match): boolean;
	/** Summary for personal history, including people who left the match. Returns null while playing. */
	matchResult?(match: Match): MatchResult | null;
	lastActionAt(match: Match): number;
	removeSeat(match: Match, seatId: string, random: Random, now: number): SeatRemoval<Match>;
	end(match: Match, now: number): Step<Match>;

	/** Optional actions must not change the prompt key or count as a response. */
	readonly replacement?: {
		promptKey(match: Match): string;
		isResponse(action: Action): boolean;
		replace(match: Match, seatId: string, person: Person, now: number): Step<Match>;
	};
	/** Decisions must use only public information and the acting computer's own hand. */
	readonly computers?: {
		readonly names: readonly string[];
		fallbackName(index: number): string;
		/** How long a computer waits before each action, unless the deployment sets its own pace for every game. */
		readonly delayMs?: number;
		/** The earliest moment at which a computer may take its turn, when the game makes turns wait. It may be later than the pace above, never sooner. Predictions do not wait for it. */
		notBefore?(match: Match): number;
		action(match: Match, personId: string): Action;
		prediction?(match: Match, personId: string): Action | null;
	};
	/** The kit calls record once on transition to an ended match, before persisting the room. */
	readonly history?: {
		record(lobby: Lobby, match: Match): void;
		hasEntries(lobby: Lobby): boolean;
	};

	/** Optional: lets the host skip the turn of a player who is offline or idle. */
	skipTurn?(match: Match, random: Random, now: number): Step<Match>;
	/** Optional: recognizes a room stored before rooms recorded their game, and returns the lobby state held in it. */
	adoptOldRoom?(stored: Readonly<Record<string, unknown>>): Lobby | null;
	/** Optional, development and tests only: `POST /api/test/<name>` turns its body into the room's next random numbers. */
	readonly testHook?: { readonly name: string; values(body: Readonly<Record<string, unknown>>): number[] };
}
