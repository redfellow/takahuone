import { z } from "zod";
import { SHARED_PORTRAITS, type RoomAction as KitRoomAction, type RoomView as KitRoomView } from "@takahuone/kit/protocol";
import { MODES, RANKS, SUITS, type GameAction, type Mode, type Rank } from "./rules/index";
import type { MatchView } from "./rules/view";

const rank = z.number().refine((value): value is Rank => RANKS.some(known => known === value));
export const gameActionSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("play"), card: z.number().int().min(0).max(200), claim: z.object({ suit: z.enum(SUITS), rank }) }),
	z.object({ type: z.literal("pass") }),
	z.object({ type: z.literal("challenge"), trait: z.enum(["rank", "suit"]) }),
	z.object({ type: z.literal("accept") })
]);
/** The group's own characters, named as their pictures in `public/heads`. */
export const CHARACTERS = SHARED_PORTRAITS;
export const lobbyChoiceSchema = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("set-character"), character: z.number().int().min(0).max(CHARACTERS.length - 1) }),
	z.object({ kind: z.literal("use-coaster") }),
	z.object({ kind: z.literal("set-mode"), mode: z.enum(MODES) })
]);
export type LobbyChoice = z.infer<typeof lobbyChoiceSchema>;

export const PLAYER_COLOURS = ["hsl(6 78% 60%)", "hsl(42 90% 56%)", "hsl(108 46% 52%)", "hsl(184 62% 50%)", "hsl(214 80% 66%)", "hsl(276 58% 68%)", "hsl(328 68% 64%)", "hsl(28 46% 52%)"] as const;
/** A player's look, as places in `PLAYER_COLOURS` and `CHARACTERS`. */
export interface PlayerLook { coasterId?: string; colour: number; character: number }
/** The lobby as one person sees it: `looks` by member id, and the characters that person can still pick, besides their own uploaded coaster. */
export interface LobbyView { mode: Mode; looks: Readonly<Record<string, PlayerLook>>; characterChoices: readonly number[]; ownCoaster: string | null }
export type RoomView = KitRoomView<MatchView, LobbyView>;
export type RoomAction = KitRoomAction<GameAction, LobbyChoice>;
