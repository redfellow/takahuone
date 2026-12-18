import type { Lesson } from "@takahuone/kit/web";
import { canRing } from "../rules/index";
import { tally } from "../rules/tally";
import type { MatchView } from "../rules/view";
import { FI } from "./strings.fi";

/** The match as the learner sees it, and whether it waits for them. */
export interface Classroom { match: MatchView; mine: boolean }
/** Whether more of some dish has been ordered than the viewer can see. */
function looksShort(match: MatchView): boolean { return tally(match.orders, match.kitchen.flatMap(entry => entry.card ? [entry.card] : [])).short.length > 0; }

const texts = FI.lessons;
/** In the order they are told when several fit. */
export const LESSONS: readonly Lesson<Classroom>[] = [
	{ id: "goal", ...texts.goal, when: ({ match }) => match.round === 1 },
	{ id: "gull", ...texts.gull, choice: true, when: ({ match, mine }) => mine && match.turn.phase === "gull" },
	{ id: "sell", ...texts.sell, choice: true, when: ({ match, mine }) => mine && match.turn.phase === "order" },
	{ id: "bell", ...texts.bell, choice: true, when: ({ match, mine }) => mine && canRing(match) && looksShort(match) },
	{ id: "draw", ...texts.draw, choice: true, when: ({ match, mine }) => mine && match.turn.phase === "choose" },
	{ id: "own", ...texts.own, when: ({ match }) => match.orders.length > 0 },
	{ id: "guess", ...texts.guess, when: ({ match, mine }) => !mine && match.orders.length > 1 }
];
