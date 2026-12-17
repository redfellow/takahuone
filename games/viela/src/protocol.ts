import { z } from "zod";
import type { RoomAction as KitRoomAction, RoomView as KitRoomView } from "@takahuone/kit/protocol";
import { GAME_MODES, type GameAction, type GameMode, type Match } from "./rules/index";

export { SKIP_AFTER_MS } from "@takahuone/kit/protocol";

export const gameActionSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("roll") }),
	z.object({ type: z.literal("choose"), option: z.number().int().min(0).max(5) }),
	z.object({ type: z.literal("taxi") })
]);
/** The Herrasmiespokeri gentlemen used on player coasters, in asset-file order. */
export const GENTLEMEN = ["harvaaja", "kiltti", "tilasto", "murre", "lurkki", "viilaaja", "nippeli", "pamppu", "minttu", "buttmuncher", "kisse", "tuhtikki", "sandels", "hattu", "jansu", "pontti", "zoolie", "matrixx", "karva", "olot", "laura"] as const;
export type Gentleman = typeof GENTLEMEN[number];
/** The drinks a player can pour into their lane; each sets only the beer's colours. */
export const DRINKS = ["lager", "tumma", "punainen", "siideri", "lonkero", "stout", "gin", "vodka", "viski"] as const;
export type Drink = typeof DRINKS[number];
/** What players choose in the lobby besides their seat and readiness. The Bat-Signal background can also be changed during a match. */
export const lobbyChoiceSchema = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("set-avatar"), gentleman: z.number().int().min(0).max(GENTLEMEN.length - 1) }),
	z.object({ kind: z.literal("set-drink"), drink: z.enum(DRINKS) }),
	z.object({ kind: z.literal("set-background"), batSignal: z.boolean() }),
	z.object({ kind: z.literal("set-mode"), mode: z.enum(GAME_MODES) })
]);
export type LobbyChoice = z.infer<typeof lobbyChoiceSchema>;

export const PLAYER_COLOURS = ["hsl(4 62% 52%)", "hsl(38 80% 50%)", "hsl(96 42% 42%)", "hsl(178 50% 38%)", "hsl(212 58% 52%)", "hsl(268 42% 58%)", "hsl(322 50% 56%)", "hsl(25 30% 40%)"] as const;
/** A player's coaster colour, portrait and drink; a look stored before drinks existed has no drink and pours lager. */
export interface PlayerLook { coasterId?: string; colour: number; gentleman: number; drink?: Drink }
export function drinkOf(look: PlayerLook): Drink { return look.drink ?? "lager"; }

/** The lobby as one person sees it: `looks` by member id, and the characters that person can still pick. */
export interface LobbyView { mode: GameMode; batSignalBackground: boolean; looks: Readonly<Record<string, PlayerLook>>; avatarChoices: readonly number[] }
export type RoomView = KitRoomView<Match, LobbyView>;
export type RoomAction = KitRoomAction<GameAction, LobbyChoice>;
