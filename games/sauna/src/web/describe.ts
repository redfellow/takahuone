import type { LoggedEvent } from "../rules/index";
import type { SoundName } from "./sound";
import { FI } from "./strings.fi";

/** One line of the journal. */
export function describe(event: LoggedEvent, nameOf: (seatId: string) => string): string {
	const texts = FI.events;
	switch (event.type) {
		case "start": return texts.start(nameOf(event.seatId));
		case "play": return texts.play(nameOf(event.seatId), FI.claim(event.claim), event.last);
		case "challenge": return texts.challenge(nameOf(event.seatId), nameOf(event.targetId), event.trait, FI.card(event.card), nameOf(event.winnerId), event.cards);
		case "end": return FI.end.reason[event.reason];
		default: return texts[event.type](nameOf(event.seatId));
	}
}
export type Reveal = Extract<LoggedEvent, { type: "challenge" }>;
/** The latest challenge, as long as nobody has played or passed after it. */
export function openReveal(log: readonly LoggedEvent[]): Reveal | null {
	const event = log.findLast(candidate => candidate.type === "challenge" || candidate.type === "play" || candidate.type === "pass" || candidate.type === "skip");
	return event?.type === "challenge" ? event : null;
}
/** The challenge that the pile on the stove followed, while the pile is still new. */
export function previousReveal(log: readonly LoggedEvent[], pileSize: number): Reveal | null {
	return pileSize > 2 || openReveal(log) ? null : log.findLast(event => event.type === "challenge") ?? null;
}
/** The trophy that was just given, until somebody goes on. */
export function openTrophy(log: readonly LoggedEvent[]): Extract<LoggedEvent, { type: "trophy" }> | null {
	const event = log.findLast(candidate => candidate.type === "trophy" || candidate.type === "play" || candidate.type === "pass" || candidate.type === "skip");
	return event?.type === "trophy" ? event : null;
}
/** What a new event sounds like, if anything. */
export function soundOf(event: LoggedEvent): SoundName | null {
	switch (event.type) {
		case "play": return event.last ? "lastCard" : "card";
		case "pass": case "skip": return "draw";
		case "challenge": return event.winnerId === event.seatId ? "caught" : "honest";
		case "trophy": return "trophy";
		case "end": return "win";
		default: return null;
	}
}
