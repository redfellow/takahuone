import type { RoomAction as KitAction, RoomView as KitView } from "@takahuone/kit/protocol";
import { z } from "zod";
import { CREATURES, THEME_IDS, type GameAction, type GameView, type Recap, type ThemeRef } from "./rules/index";

const creature = z.enum(CREATURES);
const id = z.string().min(1).max(200);
export const gameActionSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("send"), cardId: id, targetId: id, creature }),
	z.object({ type: z.literal("answer"), believes: z.boolean() }),
	z.object({ type: z.literal("peek") }),
	z.object({ type: z.literal("pass"), targetId: id, creature }),
	z.object({ type: z.literal("predict"), challengeId: id, claimIndex: z.number().int().min(0).max(5), believes: z.boolean() })
]);
export const lobbyChoiceSchema = z.object({ kind: z.literal("set-theme"), themeId: z.enum(THEME_IDS) });
export type LobbyChoice = z.infer<typeof lobbyChoiceSchema>;

export const ROACHLIKE_SEATS = { min: 2, max: 6 } as const;

export const PLAYER_ICON_SHAPES = ["round", "square", "oval", "diamond", "hex", "triangle"] as const;
export const PLAYER_ICON_COLOURS = ["hsl(4 45% 60%)", "hsl(38 55% 56%)", "hsl(88 35% 52%)", "hsl(168 35% 50%)", "hsl(208 45% 60%)", "hsl(262 35% 64%)", "hsl(318 35% 62%)", "hsl(25 20% 48%)"] as const;
export type PlayerIconShape = typeof PLAYER_ICON_SHAPES[number];
export interface PlayerIcon { shape: number; colour: number }
export interface LobbyView { theme: ThemeRef; history: Recap[]; icons: Record<string, PlayerIcon> }
export interface Appearance { theme: ThemeRef }
export type RoomView = KitView<GameView, LobbyView>;
export type RoomAction = KitAction<GameAction, LobbyChoice>;
