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
/** The group's own characters, named as their pictures in `public/heads`. The first eight are also the cards of Herrasmiespokeri. */
export const PORTRAITS = ["harvaaja", "kiltti", "tilasto", "murre", "lurkki", "viilaaja", "nippeli", "pamppu", "minttu", "buttmuncher", "kisse", "tuhtikki", "sandels", "hattu", "jansu", "pontti", "zoolie", "matrixx", "karva", "olot", "laura"] as const;
export const lobbyChoiceSchema = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("set-theme"), themeId: z.enum(THEME_IDS) }),
	z.object({ kind: z.literal("set-coaster"), portrait: z.number().int().min(0).max(PORTRAITS.length - 1) })
]);
export type LobbyChoice = z.infer<typeof lobbyChoiceSchema>;

export const ROACHLIKE_SEATS = { min: 2, max: 6 } as const;

export const PLAYER_COLOURS = ["hsl(4 60% 58%)", "hsl(38 70% 55%)", "hsl(88 45% 50%)", "hsl(168 45% 48%)", "hsl(208 60% 62%)", "hsl(262 50% 68%)", "hsl(318 50% 64%)", "hsl(25 35% 52%)"] as const;
/** A player's coaster, as places in `PORTRAITS` and `PLAYER_COLOURS`. */
export interface PlayerCoaster { coasterId?: string; portrait: number; colour: number }
/** The lobby as one person sees it: `coasters` by member id, and the portraits that person can still pick. */
export interface LobbyView { theme: ThemeRef; history: Recap[]; coasters: Readonly<Record<string, PlayerCoaster>>; portraitChoices: readonly number[] }
export interface Appearance { theme: ThemeRef }
export type RoomView = KitView<GameView, LobbyView>;
export type RoomAction = KitAction<GameAction, LobbyChoice>;
