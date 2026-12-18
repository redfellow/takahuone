import { z } from "zod";

const id = z.string().min(1).max(200);
/** Counts characters (code points) after NFC normalization, so an emoji or a decomposed "ä" counts as one. */
function characters(text: string): number { return [...text].length; }
export const nameSchema = z.string().trim().transform(s => s.normalize("NFC"))
	.refine(s => characters(s) >= 1, "Anna nimi.")
	.refine(s => characters(s) <= 24, "Nimi saa olla enintään 24 merkkiä.");
/** The envelope shared by all games. `game` carries a move in the match and `choice` a lobby choice; the room's own game checks what is inside them. */
export const commandSchema = z.object({
	id, revision: z.number().int().nonnegative(), action: z.discriminatedUnion("kind", [
		z.object({ kind: z.literal("game"), action: z.unknown() }),
		// `game` names the game the choice was made for; one made for a game the host has since changed is refused.
		z.object({ kind: z.literal("choice"), choice: z.unknown(), game: id.optional() }),
		// `key` is the ready key the player saw when tapping ready; a stale one is refused, so nobody readies for a game the host has since changed.
		z.object({ kind: z.literal("ready"), ready: z.boolean(), key: z.string().max(200).optional() }),
		z.object({ kind: z.literal("sit") }),
		z.object({ kind: z.literal("stand") }),
		z.object({ kind: z.literal("leave-table") }),
		z.object({ kind: z.literal("set-open"), open: z.boolean() }),
		z.object({ kind: z.literal("rematch") }),
		z.object({ kind: z.literal("lobby"), endRunning: z.literal(true).optional() }),
		z.object({ kind: z.literal("end") }),
		z.object({ kind: z.literal("close-lobby") }),
		z.object({ kind: z.literal("remove"), seatId: id }),
		z.object({ kind: z.literal("request-seat"), seatId: id }),
		z.object({ kind: z.literal("vote"), approve: z.boolean() }),
		z.object({ kind: z.literal("add-computer") }),
		z.object({ kind: z.literal("skip-turn") }),
		z.object({ kind: z.literal("set-game"), gameId: id })
	])
});
export type Command = z.infer<typeof commandSchema>;
/** Everything a member can ask of a room, with the room's game filling in its own moves and lobby choices. */
export type RoomAction<Action = unknown, Choice = unknown> =
	| Exclude<Command["action"], { kind: "game" | "choice" }>
	| { kind: "game"; action: Action }
	| { kind: "choice"; choice: Choice; game?: string };
export const joinSchema = z.object({ roomId: id, name: nameSchema, token: z.string().max(200).optional() });
export const createRoomSchema = z.object({ gameId: id.refine(value => value.trim().length > 0) });

export interface MemberView { id: string; name: string; online: boolean; seated: boolean; ready: boolean; computer: boolean }
export interface VoteView { seatId: string; requesterId: string; voters: string[]; approvals: string[]; rejected: string[] }
export interface SeatLimits { readonly min: number; readonly max: number }
/** A game the room can change to, as far as the host needs to know before changing. */
export interface GameOption { id: string; seats: SeatLimits; computers: boolean }
/** One person's view of a room. `match` and `lobby` hold what the room's game has prepared for that person; `running` is false once the match has ended. */
export interface RoomView<MatchView = unknown, LobbyView = unknown> {
	id: string; gameId: string; revision: number; me: string; hostId: string; members: MemberView[]; seats: SeatLimits;
	countdownAt: number | null; match: MatchView | null; running: boolean; lobby: LobbyView; readyKey: string; open: boolean; notice: string; serverTime: number;
	waitingSeatId: string | null; vote: VoteView | null; promptAt: number | null;
	/** Every hosted game, the room's own included. */
	games: GameOption[];
}
export interface OpenRoomView { id: string; gameId: string; hostName: string; seatedCount: number; spectatorCount: number; playing: boolean }
export interface RoomInfo { id: string; gameId: string; appearance?: unknown }
export type Reply = { ok: true; token?: string } | { ok: false; error: string };
/** Milliseconds of inactivity after which the host may skip an online player's turn. */
export const SKIP_AFTER_MS = 60000;

export const COASTER_UPLOAD = { minSide: 257, maxSide: 4096, byteLimit: 512_000 } as const;

/**
 * Where a picture sits in a round coaster. `zoom` 1 is the smallest that fills it. `x` and `y` move the picture from the middle,
 * in coaster widths, so the same crop fits a coaster of any size.
 */
export const coasterCropSchema = z.object({ zoom: z.number().min(1), x: z.number(), y: z.number() });
export type CoasterCropChoice = z.infer<typeof coasterCropSchema>;
/** The whole picture behind a coaster, as base64, and how it was cropped. Only its owner gets it. */
export interface CoasterOriginal { image: string; crop: CoasterCropChoice }

export const SHARED_PORTRAITS = ["harvaaja", "kiltti", "tilasto", "murre", "lurkki", "viilaaja", "nippeli", "pamppu", "minttu", "buttmuncher", "kisse", "tuhtikki", "sandels", "hattu", "jansu", "pontti", "zoolie", "matrixx", "karva", "olot", "laura"] as const;
export const profileLookSchema = z.enum([...SHARED_PORTRAITS, "custom", ""]);
export type ProfileLookChoice = z.infer<typeof profileLookSchema>;

export interface PlayerProfile {
	name: string;
	look: ProfileLookChoice;
	coasterId: string | null;
	/** Whether the whole picture is kept, so that the coaster can be cropped again. */
	croppable: boolean;
}

export interface AccountState {
	clientId: string | null;
	profile: PlayerProfile | null;
}

export const matchOutcomeSchema = z.enum(["win", "shared-win", "loss", "unfinished", "left"]);
export type MatchOutcome = z.infer<typeof matchOutcomeSchema>;
export const personalResultSchema = z.object({
	matchId: id,
	gameId: id,
	endedAt: z.number().int().nonnegative(),
	outcome: matchOutcomeSchema,
	opponents: z.array(z.object({ name: nameSchema, computer: z.boolean() }))
});
export type PersonalResult = z.infer<typeof personalResultSchema>;
export interface GameHistoryTally { gameId: string; wins: number; losses: number }
export interface PersonalHistoryPage { results: PersonalResult[]; tallies: GameHistoryTally[] }
export interface GuestResult { id: string; receipt: string; result: PersonalResult }
