import type { GameServer } from "@takahuone/kit/server";
import { kaamoskuume } from "@takahuone/kaamoskuume/server";
import { roachlike } from "@takahuone/roachlike/server";
import { snagari } from "@takahuone/snagari/server";
import { viela } from "@takahuone/viela/server";

/** The games available when creating a room. */
export const GAMES: readonly [GameServer, ...GameServer[]] = [viela, roachlike, kaamoskuume, snagari];
