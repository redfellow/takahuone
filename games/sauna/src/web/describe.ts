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
