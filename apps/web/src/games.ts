import type { GameWeb } from "@takahuone/kit/web";
import { kaamoskultakuume } from "@takahuone/kaamoskultakuume/web";
import { roachlike } from "@takahuone/roachlike/web";
import { viela } from "@takahuone/viela/web";

/** The hosted games, in the same order as on the server. */
export const GAMES: readonly [GameWeb, ...GameWeb[]] = [viela, roachlike, kaamoskultakuume];
export const GAMES_BY_ID: ReadonlyMap<string, GameWeb> = new Map(GAMES.map(game => [game.id, game]));
