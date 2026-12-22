import { z } from "zod";
import { SHARED_PORTRAITS, type RoomAction as KitRoomAction, type RoomView as KitRoomView } from "@takahuone/kit/protocol";
import { CARDS } from "./rules/cards";
import { COMPUTER_LEVELS, type ComputerLevel } from "./rules/computer";
import type { GameAction } from "./rules/index";
import type { MatchView } from "./rules/view";

export const gameActionSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("draw") }),
	z.object({ type: z.literal("bell") }),
	z.object({ type: z.literal("sell"), side: z.union([z.literal(0), z.literal(1)]) }),
	z.object({ type: z.literal("turn-order"), order: z.number().int().min(0).max(CARDS.length - 1) }),
	z.object({ type: z.literal("guess"), moment: z.string().max(20), over: z.boolean() })
]);
/** The group's own characters, named as their pictures in `public/heads`. */
export const CHARACTERS = SHARED_PORTRAITS;
export const lobbyChoiceSchema = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("set-character"), character: z.number().int().min(0).max(CHARACTERS.length - 1) }),
	z.object({ kind: z.literal("use-coaster") }),
	z.object({ kind: z.literal("set-computers"), level: z.enum(COMPUTER_LEVELS) })
]);
export type LobbyChoice = z.infer<typeof lobbyChoiceSchema>;

/** Bright enough to stand out from the night street. */
export const PLAYER_COLOURS = ["hsl(6 78% 60%)", "hsl(42 90% 56%)", "hsl(108 46% 52%)", "hsl(184 62% 50%)", "hsl(214 80% 66%)", "hsl(276 58% 68%)", "hsl(328 68% 64%)", "hsl(28 46% 52%)"] as const;
/** A player's look, as places in `PLAYER_COLOURS` and `CHARACTERS`. */
export interface PlayerLook { coasterId?: string; colour: number; character: number }
/** The lobby as one person sees it: `looks` by member id, and the characters that person can still pick, besides their own uploaded coaster. */
export interface LobbyView { looks: Readonly<Record<string, PlayerLook>>; characterChoices: readonly number[]; ownCoaster: string | null; computers: ComputerLevel }
export type RoomView = KitRoomView<MatchView, LobbyView>;
export type RoomAction = KitRoomAction<GameAction, LobbyChoice>;
