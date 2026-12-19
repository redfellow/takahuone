// Computer players. They decide from the view that a person in their seat would get, so hidden cards are out of their reach.
import { canChallenge, legalClaims, RULES, type Card, type Claim, type GameAction, type Trait } from "./index";
import type { MatchView } from "./view";

/** A number from 0 to 1 that stays the same for the same question, so a computer does not change its mind while it waits. */
function whim(...parts: readonly (string | number)[]): number {
	let value = 2166136261;
	for (const character of parts.join(":")) { value = Math.imul(value ^ character.charCodeAt(0), 16777619); }
	value = Math.imul(value ^ (value >>> 15), 2246822507);
	return ((value ^ (value >>> 13)) >>> 0) / 2 ** 32;
}
function pick<T>(items: readonly T[], chance: number): T { return items[Math.min(items.length - 1, Math.floor(chance * items.length))]!; }
function fits(card: Card, claim: Claim): boolean { return card.suit === claim.suit && card.rank === claim.rank; }

/** How likely the top claim is a lie: its player needed one of the cards that fit, and the viewer holds some of them or has seen them leave the game in a challenge. */
function suspicion(view: MatchView): number {
	const top = view.pile.at(-1)!;
	const { copies } = RULES[view.mode];
	const { suits, ranks } = legalClaims(view.pile.at(-2)?.claim ?? null);
	const seen = [...view.hand, ...view.log.flatMap(event => event.type === "challenge" ? [event.card] : [])];
	const honest = suits.length * ranks.length * copies - seen.filter(card => suits.some(suit => ranks.some(rank => fits(card, { suit, rank })))).length;
	const unseen = 3 * 10 * copies + 2 * RULES[view.mode].wilds - seen.length;
	const hand = (view.seats.find(seat => seat.id === top.seatId)?.cards ?? 0) + 1;
	const couldNot = (1 - Math.max(0, honest) / unseen) ** hand;
	// Every copy of the claimed card that the viewer knows about makes it less likely that another is in the pile.
	const held = seen.filter(card => fits(card, top.claim)).length;
	return Math.min(1, couldNot + (1 - couldNot) * (held / copies) * 0.7);
}
function weakerTrait(view: MatchView, seatId: string): Trait {
	const { claim } = view.pile.at(-1)!;
	const sameSuit = view.hand.filter(card => card.suit === claim.suit).length;
	const sameRank = view.hand.filter(card => card.rank === claim.rank).length;
	// A player without a fitting card usually has the suit but not the number.
	const rankIsWrong = 0.6 + 0.12 * sameRank - 0.05 * sameSuit;
	return whim(view.id, view.log.length, seatId, "trait") < rankIsWrong ? "rank" : "suit";
}
/** The challenge this computer wants to make, its answer to a last card, or null when it lets the card be. */
export function chooseResponse(view: MatchView, seatId: string): GameAction | null {
	const waiting = view.lastCard?.waiting.includes(seatId) ?? false;
	if (!canChallenge(view, seatId) || (view.lastCard && !waiting)) { return null; }
	const top = view.pile.at(-1)!;
	const rivals = view.seats.filter(seat => !seat.removed).length - 1;
	// The more there are to doubt, the less often each one does. A big pile tempts, and a trophy must not be given away.
	const limit = 0.5 + 0.06 * rivals - Math.min(0.16, view.pile.length * 0.016) - (waiting ? 0.2 : 0);
	const mood = whim(view.id, top.seatId, view.log.findLast(event => event.type === "play")?.number ?? 0, seatId) * 0.5 - 0.25;
	if (suspicion(view) + mood > limit) { return { type: "challenge", trait: weakerTrait(view, seatId) }; }
	return waiting ? { type: "accept" } : null;
}

/** A turn: usually an honest card when there is one, and otherwise a half-true one, a plain lie or a pass. */
export function chooseTurn(view: MatchView, seatId: string): GameAction {
	const { suits, ranks } = legalClaims(view.pile.at(-1)?.claim ?? null);
	const claims = ranks.flatMap(rank => suits.map((suit): Claim => ({ suit, rank })));
	function roll(what: string): number { return whim(view.id, view.log.at(-1)?.number ?? 0, seatId, what); }
	const honest = claims.flatMap(claim => view.hand.filter(card => fits(card, claim)).map(card => ({ card, claim })));
	if (honest.length > 0 && roll("honest") < 0.75) {
		// The lowest one, because it leaves room for the next cards.
		const { card, claim } = honest[0]!;
		return { type: "play", card: card.id, claim };
	}
	if (view.hand.length < 9 && roll("pass") < 0.15) { return { type: "pass" }; }
	const low = claims.slice(0, Math.max(suits.length, Math.ceil(claims.length / 2)));
	const claim = pick(low, roll("claim"));
	const half = view.hand.filter(card => card.suit === "any" || card.rank === "any" || card.suit === claim.suit || card.rank === claim.rank);
	const card = pick(half.length > 0 ? half : view.hand, roll("card"));
	return { type: "play", card: card.id, claim: typeof card.rank === "number" && ranks.includes(card.rank) ? { suit: claim.suit, rank: card.rank } : claim };
}
