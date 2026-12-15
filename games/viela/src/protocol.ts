import { z } from "zod";
import { GAME_MODES, type GameMode, type Match } from "@viela/game";

const id = z.string().min(1).max(200);
/** Counts characters (code points) after NFC normalization, so an emoji or a decomposed "ä" counts as one. */
function characters(text: string): number { return [...text].length; }
export const nameSchema = z.string().trim().transform(s => s.normalize("NFC"))
	.refine(s => characters(s) >= 1, "Anna nimi.")
	.refine(s => characters(s) <= 24, "Nimi saa olla enintään 24 merkkiä.");
export const gameActionSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("roll") }),
	z.object({ type: z.literal("choose"), option: z.number().int().min(0).max(5) }),
	z.object({ type: z.literal("taxi") })
]);
/** The eight Herrasmiespokeri gentlemen used on player coasters, in asset-file order. */
export const GENTLEMEN = ["harvaaja", "kiltti", "tilasto", "murre", "lurkki", "viilaaja", "nippeli", "pamppu", "minttu", "buttmuncher", "kisse", "tuhtikki", "sandels", "hattu", "jansu", "pontti", "zoolie", "matrixx", "karva", "olot", "laura"] as const;
export type Gentleman = typeof GENTLEMEN[number];
/** The drinks a player can pour into their lane; each sets only the beer's colours. */
export const DRINKS = ["lager", "tumma", "punainen", "siideri", "lonkero", "stout", "gin", "vodka", "viski"] as const;
export type Drink = typeof DRINKS[number];
export const commandSchema = z.object({
	id, revision: z.number().int().nonnegative(), action: z.discriminatedUnion("kind", [
		z.object({ kind: z.literal("game"), action: gameActionSchema }),
		// `mode` is the game mode the player saw when tapping ready; a stale one is refused, so nobody readies for rules the host has since changed.
		z.object({ kind: z.literal("ready"), ready: z.boolean(), mode: z.enum(GAME_MODES).optional() }),
		z.object({ kind: z.literal("set-avatar"), gentleman: z.number().int().min(0).max(GENTLEMEN.length - 1) }),
		z.object({ kind: z.literal("set-drink"), drink: z.enum(DRINKS) }),
		z.object({ kind: z.literal("sit") }),
		z.object({ kind: z.literal("stand") }),
		z.object({ kind: z.literal("leave-table") }),
		z.object({ kind: z.literal("set-open"), open: z.boolean() }),
		z.object({ kind: z.literal("set-background"), batSignal: z.boolean() }),
		z.object({ kind: z.literal("set-mode"), mode: z.enum(GAME_MODES) }),
		z.object({ kind: z.literal("rematch") }),
		z.object({ kind: z.literal("lobby") }),
		z.object({ kind: z.literal("end") }),
		z.object({ kind: z.literal("close-lobby") }),
		z.object({ kind: z.literal("remove"), seatId: id }),
		z.object({ kind: z.literal("skip-turn") })
	])
});
export type Command = z.infer<typeof commandSchema>;
export type RoomAction = Command["action"];
export const joinSchema = z.object({ roomId: id, name: nameSchema, token: z.string().max(200).optional() });

export const PLAYER_COLOURS = ["hsl(4 62% 52%)", "hsl(38 80% 50%)", "hsl(96 42% 42%)", "hsl(178 50% 38%)", "hsl(212 58% 52%)", "hsl(268 42% 58%)", "hsl(322 50% 56%)", "hsl(25 30% 40%)"] as const;
/** A player's coaster colour, portrait and drink; a look stored before drinks existed has no drink and pours lager. */
export interface PlayerLook { colour: number; gentleman: number; drink?: Drink }
export function drinkOf(look: PlayerLook): Drink { return look.drink ?? "lager"; }
export interface MemberView { id: string; name: string; online: boolean; seated: boolean; ready: boolean; look: PlayerLook }
export interface RoomView {
	id: string; revision: number; me: string; hostId: string; members: MemberView[]; avatarChoices?: readonly number[]; countdownAt: number | null;
	game: Match | null; mode: GameMode; open: boolean; batSignalBackground: boolean; notice: string; serverTime: number;
}
export interface OpenRoomView { id: string; hostName: string; seatedCount: number; spectatorCount: number; playing: boolean }
export type Reply = { ok: true; token?: string } | { ok: false; error: string };
/** Milliseconds of inactivity after which the host may skip an online player's turn. */
export const SKIP_AFTER_MS = 60000;
