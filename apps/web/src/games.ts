import type { GameWeb } from "@takahuone/kit/web";
import { kaamoskuume } from "@takahuone/kaamoskuume/web";
import { roachlike } from "@takahuone/roachlike/web";
import { snagari } from "@takahuone/snagari/web";
import { viela } from "@takahuone/viela/web";

/** The hosted games, in the same order as on the server. */
export const GAMES: readonly [GameWeb, ...GameWeb[]] = [viela, roachlike, kaamoskuume, snagari];
export const GAMES_BY_ID: ReadonlyMap<string, GameWeb> = new Map(GAMES.map(game => [game.id, game]));
