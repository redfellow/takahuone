import type { Lesson } from "@takahuone/kit/web";
import type { MatchView } from "../rules/view";
import { FI } from "./strings.fi";

/** The match as the learner sees it, and what it waits for them to do. */
export interface Classroom { match: MatchView; /** It is the learner's turn to play or pass. */ mine: boolean; /** The learner must answer a last card. */ asked: boolean; /** The learner may challenge the top card. */ mayDoubt: boolean }

function hasTwins({ hand }: MatchView): boolean { return hand.some((card, index) => hand.some((other, place) => place > index && other.suit === card.suit && other.rank === card.rank)); }
const texts = FI.lessons;
/** In the order they are told when several fit. */
export const LESSONS: readonly Lesson<Classroom>[] = [
	{ id: "goal", ...texts.goal, when: () => true },
	{ id: "last-card", ...texts.lastCard, choice: true, when: ({ asked }) => asked },
	{ id: "start", ...texts.start, choice: true, when: ({ match, mine }) => mine && match.pile.length === 0 },
	{ id: "after-ten", ...texts.afterTen, choice: true, when: ({ match, mine }) => mine && match.pile.at(-1)?.claim.rank === 10 },
	{ id: "raise", ...texts.raise, choice: true, when: ({ match, mine }) => mine && match.pile.length > 0 },
	{ id: "doubt", ...texts.doubt, when: ({ mine, mayDoubt }) => mayDoubt && !mine },
	{ id: "any-suit", ...texts.anySuit, when: ({ match }) => match.hand.some(card => card.suit === "any") },
	{ id: "any-rank", ...texts.anyRank, when: ({ match }) => match.hand.some(card => card.rank === "any") },
	{ id: "twins", ...texts.twins, when: ({ match }) => hasTwins(match) },
	{ id: "one-left", ...texts.oneLeft, when: ({ match }) => match.hand.length === 1 },
	{ id: "trophy", ...texts.trophy, when: ({ match }) => match.log.some(event => event.type === "trophy") },
	{ id: "embers", ...texts.embers, when: ({ match }) => match.deck <= match.fullDeck / 3 }
];
