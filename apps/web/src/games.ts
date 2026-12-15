import type { GameWeb } from "@takahuone/kit/web";
import { roachlike } from "@takahuone/roachlike/web";
import { viela } from "@takahuone/viela/web";

/** The hosted games, in the same order as on the server. */
export const GAMES: readonly [GameWeb, ...GameWeb[]] = [viela, roachlike];
