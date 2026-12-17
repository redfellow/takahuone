import type { Lesson } from "@takahuone/kit/web";
import { forecast } from "../rules/forecast";
import { weightOf } from "../rules/index";
import type { PublicMatch, PublicSeat } from "../rules/view";
import { FI } from "./strings.fi";

/** The match as the table shows it, the learner's seat, and whether the match waits for them. */
export interface Classroom { match: PublicMatch; seat: PublicSeat; mine: boolean }

function rolling({ match, mine }: Classroom): boolean { return mine && match.turn.phase === "roll"; }
/** The gold at the learner's feet, when they can take it. */
function find({ match, seat, mine }: Classroom): readonly number[] | null { return mine && match.turn.phase === "dig" && seat.place !== null ? match.trail[seat.place] ?? null : null; }
function weight({ match, seat }: Classroom): number { return weightOf(seat.load.length, match.pocket); }

const texts = FI.lessons;
/** In the order they are told when several fit. */
export const LESSONS: readonly Lesson<Classroom>[] = [
	{ id: "goal", ...texts.goal, when: ({ match }) => match.expedition === 1 },
	{ id: "bury", ...texts.bury, choice: true, when: ({ match, mine }) => mine && match.turn.phase === "bury" },
	{ id: "last-turn", ...texts.lastTurn, when: ({ match, seat }) => match.lastTurn && !seat.back },
	{ id: "leave", ...texts.leave, choice: true, when: room => rolling(room) && room.seat.place === null },
	{ id: "stash", ...texts.stash, choice: true, when: room => (find(room)?.length ?? 0) > 1 },
	{ id: "first-gold", ...texts.firstGold, choice: true, when: room => find(room) !== null && room.seat.load.length < room.match.pocket },
	{ id: "next-gold", ...texts.nextGold, choice: true, when: room => find(room) !== null && room.seat.load.length >= room.match.pocket },
	{ id: "pit", ...texts.pit, choice: true, when: ({ match, seat, mine }) => mine && match.turn.phase === "dig" && seat.place !== null && match.trail[seat.place] === null },
	{ id: "late", ...texts.late, choice: true, when: room => rolling(room) && !room.seat.turned && forecast(room.match, room.seat)?.late === true },
	{ id: "turn-back", ...texts.turnBack, choice: true, when: room => rolling(room) && room.seat.place !== null && !room.seat.turned && room.seat.load.length > 0 },
	{ id: "deeper", ...texts.deeper, choice: true, when: room => rolling(room) && room.seat.place !== null && !room.seat.turned && room.seat.load.length === 0 },
	{ id: "way-home", ...texts.wayHome, choice: true, when: room => rolling(room) && room.seat.turned && weight(room) > 0 },
	{ id: "torches", ...texts.torches, when: ({ match }) => match.torches < match.fullTorches },
	{ id: "dusk", ...texts.dusk, when: ({ match, seat }) => !seat.back && match.torches > 0 && match.torches <= match.fullTorches / 3 },
	{ id: "home", ...texts.home, when: ({ seat }) => seat.back && seat.safe.length > 0 },
	{ id: "beanie", ...texts.beanie, when: ({ match }) => match.gear === 1 },
	{ id: "snowshoes", ...texts.snowshoes, when: ({ match }) => match.gear === 2 }
];
