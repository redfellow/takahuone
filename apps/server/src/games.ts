import type { GameServer } from "@takahuone/kit/server";
import { roachlike } from "@takahuone/roachlike/server";
import { viela } from "@takahuone/viela/server";

/** The hosted games. A room created without naming a game plays the first one. */
export const GAMES: readonly [GameServer, ...GameServer[]] = [viela, roachlike];
