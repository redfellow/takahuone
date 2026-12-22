import type { Match, Seat } from "./index";

export const AWARD_KEYS = ["sharp-ear", "false-alarm", "gull-friend", "top-seller", "oracle"] as const;
export type AwardKey = (typeof AWARD_KEYS)[number];
export interface Award { key: AwardKey; seatIds: string[]; count: number }

/** What each award counts, and how much of it is worth mentioning. */
const MEASURES: Readonly<Record<AwardKey, { count: (seat: Seat) => number; least: number }>> = {
	"sharp-ear": { count: seat => seat.record.rightBells, least: 2 },
	"false-alarm": { count: seat => seat.record.wrongBells, least: 2 },
	"gull-friend": { count: seat => seat.record.gulls, least: 2 },
	"top-seller": { count: seat => seat.record.sold, least: 8 },
	oracle: { count: seat => seat.record.rightGuesses, least: 2 }
};
/** Awards of a match that was played to its end. Each goes to one clear leader or to two who share it. */
export function awards(match: Match): Award[] {
	if (match.endReason !== "finished") { return []; }
	const seats = match.seats.filter(seat => !seat.removed);
	return AWARD_KEYS.flatMap(function (key) {
		const { count, least } = MEASURES[key];
		const best = Math.max(...seats.map(count));
		const holders = seats.filter(seat => count(seat) === best);
		return best >= least && holders.length <= 2 && holders.length < seats.length ? [{ key, seatIds: holders.map(seat => seat.id), count: best }] : [];
	});
}
