import type { Lesson } from "@takahuone/kit/web";
import { modeOf, pairingChoices, PINTS_PER_TURN, regulars, ROUNDS, taxiSlips, type Match, type Seat, type TurnEnd } from "../rules/index";
import { FI } from "./strings.fi";

/** The match, the learner's seat, whether the match waits for their choice, and whether nobody is passing out just now. */
export interface Classroom { match: Match; seat: Seat; mine: boolean; calm: boolean }

function choosing({ match, mine }: Classroom): boolean { return mine && match.turn.phase === "choose"; }
function deciding({ match, mine }: Classroom): boolean { return mine && match.turn.phase === "decide"; }
/** Whether the latest turn was the learner's and ended this way. */
function justEnded({ match, seat, calm }: Classroom, end: TurnEnd): boolean { const last = match.log.at(-1); return calm && last?.seatId === seat.id && last.end === end; }
function rivalCoasters({ match, seat }: Classroom): boolean { return Object.values(match.pubs).some(pub => pub.regularOf === null && Object.keys(pub.coasters).some(owner => owner !== seat.id)); }

const texts = FI.lessons;
/** In the order they are told when several fit. */
export const LESSONS: readonly Lesson<Classroom>[] = [
	{ id: "split", ...texts.split, choice: true, when: room => choosing(room) && pairingChoices(room.match, room.match.turn.dice!).some(choice => choice.moves.length === 2) },
	{ id: "pairs", ...texts.pairs, choice: true, when: choosing },
	{ id: "slip", ...texts.slip, choice: true, when: room => deciding(room) && taxiSlips(room.match).length > 0 },
	{ id: "last-round", ...texts.lastRound, choice: true, when: room => deciding(room) && Object.entries(room.match.turn.pints).some(([pub, round]) => round === ROUNDS[Number(pub) as keyof typeof ROUNDS]) },
	{ id: "decide", ...texts.decide, choice: true, when: deciding },
	{ id: "three-pints", ...texts.threePints, choice: true, when: room => deciding(room) && Object.keys(room.match.turn.pints).length >= PINTS_PER_TURN },
	{ id: "goal", ...texts.goal, when: ({ match }) => match.log.length === 0 },
	{ id: "passed-out", ...texts.passedOut, when: room => justEnded(room, "passed-out") },
	{ id: "regular", ...texts.regular, when: ({ match, seat }) => regulars(match, seat.id).length > 0 },
	{ id: "coaster", ...texts.coaster, when: room => justEnded(room, "taxi") },
	{ id: "rival-regular", ...texts.rivalRegular, when: ({ match, seat }) => Object.values(match.pubs).some(pub => pub.regularOf !== null && pub.regularOf !== seat.id) },
	{ id: "jump", ...texts.jump, when: room => modeOf(room.match) === "speed" && rivalCoasters(room) }
];
