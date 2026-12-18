import { z } from "zod";
import { SHARED_PORTRAITS, type RoomAction as KitRoomAction, type RoomView as KitRoomView } from "@takahuone/kit/protocol";
import type { GameAction } from "./rules/index";
import type { PublicMatch } from "./rules/view";

/** The longest trail, for six players, has this much gold. */
const MOST_GOLD = 64;
const piece = z.number().int().min(0).max(MOST_GOLD - 1);
export const gameActionSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("roll"), turnBack: z.boolean() }),
	z.object({ type: z.literal("take") }),
	z.object({ type: z.literal("drop"), piece }),
	z.object({ type: z.literal("leave") }),
	z.object({ type: z.literal("bury"), order: z.array(piece).max(MOST_GOLD) })
]);
/** The group's own characters, named as their pictures in `public/heads`. */
export const CHARACTERS = SHARED_PORTRAITS;
export const lobbyChoiceSchema = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("set-character"), character: z.number().int().min(0).max(CHARACTERS.length - 1) }),
	z.object({ kind: z.literal("use-coaster") })
]);
export type LobbyChoice = z.infer<typeof lobbyChoiceSchema>;

/** Bright enough to stand out from the snow at night. */
export const PLAYER_COLOURS = ["hsl(6 78% 60%)", "hsl(42 90% 56%)", "hsl(108 46% 52%)", "hsl(184 62% 50%)", "hsl(214 80% 66%)", "hsl(276 58% 68%)", "hsl(328 68% 64%)", "hsl(28 46% 52%)"] as const;
/** A player's look, as places in `PLAYER_COLOURS` and `CHARACTERS`. */
export interface PlayerLook { coasterId?: string; colour: number; character: number }
/** The lobby as one person sees it: `looks` by member id, and the characters that person can still pick, besides their own uploaded coaster. */
export interface LobbyView { looks: Readonly<Record<string, PlayerLook>>; characterChoices: readonly number[]; ownCoaster: string | null }
export type RoomView = KitRoomView<PublicMatch, LobbyView>;
export type RoomAction = KitRoomAction<GameAction, LobbyChoice>;
