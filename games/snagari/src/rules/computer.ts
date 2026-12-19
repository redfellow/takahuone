// Computer sellers. They decide from their own view, so their own card and the deck are out of their reach.
import { CARDS, type Card, type Side } from "./cards";
import { turnable, type GameAction } from "./index";
import { tally, type Order } from "./tally";
import type { MatchView } from "./view";

/** How well the computers play. The easy ones err like people do: see `MISJUDGEMENT`. */
export const COMPUTER_LEVELS = ["easy", "hard"] as const;
export type ComputerLevel = typeof COMPUTER_LEVELS[number];

function hash(text: string): number {
	let value = 2166136261;
	for (const character of text) { value = Math.imul(value ^ character.charCodeAt(0), 16777619); }
	return value >>> 0;
}
/** The cards that the viewer has not seen in this round. One of them is their own. */
export function unseen(view: MatchView): Card[] {
	const seen = new Set<number>([...view.kitchen.flatMap(entry => entry.card ? [entry.card.id] : []), ...view.orders.map(order => order.card.id), ...(view.drawn ? [view.drawn.id] : [])]);
	return CARDS.filter(card => !seen.has(card.id) && !(card.kind === "gull" && view.gullsSeen.includes(card.gull)));
}
/** How much less likely a card is when the latest seller, who sees it, would have had a better choice. */
const DOUBT = 0.2;
/**
 * How well the viewer's own card, if it were `own`, explains what the latest seller did.
 * The seller saw that card. They drew instead of ringing, so the earlier orders probably fitted it, and they would not have picked the worse side of their card for nothing.
 */
function plausibility(view: MatchView, known: readonly Card[], own: Card): number {
	const last = view.orders.at(-1);
	if (!last || last.seatId !== view.sellerId || last.gull) { return 1; }
	const kitchen = [...known, own];
	function short(orders: readonly Pick<Order, "card" | "side">[]): boolean { return tally(orders, kitchen).short.length > 0; }
	const earlier = view.orders.slice(0, -1);
	if (short(earlier)) { return DOUBT; }
	return short(view.orders) && !short([...earlier, { card: last.card, side: last.side === 0 ? 1 : 0 }]) ? DOUBT : 1;
}
/** How likely it is that too much has been sold, given what the viewer sees and what the latest seller did. */
export function chanceOfShortage(view: MatchView, orders: readonly Pick<Order, "card" | "side">[] = view.orders, level: ComputerLevel = "hard"): number {
	const known = view.kitchen.flatMap(entry => entry.card ? [entry.card] : []);
	let all = 0;
	let short = 0;
	for (const own of unseen(view)) {
		const weight = level === "hard" ? plausibility(view, known, own) : 1;
		all += weight;
		if (tally(orders, [...known, own]).short.length > 0) { short += weight; }
	}
	return short / all;
}
/** How sure this computer wants to be before it rings, from 0.45 to 0.65. It changes by round. */
export function caution(view: MatchView): number { return 0.45 + (hash(`${view.id}:${view.round}:${view.turn.seatId}`) % 21) / 100; }

/**
 * How far an easy computer's idea of a risk can be from the truth, either way. It also reads nothing into what the latest seller did.
 * Simulated so that a person who rings when a dish is two over what they see wins about every other match of two. Change it only with a new simulation.
 */
const MISJUDGEMENT = 0.6;
/** The same situation is always misjudged in the same way, so a choice does not depend on when it is asked for. */
function judge(view: MatchView, level: ComputerLevel, option: number, orders?: readonly Pick<Order, "card" | "side">[]): number {
	const chance = chanceOfShortage(view, orders, level);
	// What is certain is plain to anyone.
	if (level === "hard" || chance === 0 || chance === 1) { return chance; }
	return chance + (hash(`${option}:${view.moment}:${view.turn.seatId}:${view.id}`) % 1001 / 500 - 1) * MISJUDGEMENT;
}
function least(options: readonly number[], risk: (option: number) => number): number {
	const risks = options.map(risk);
	return options[risks.indexOf(Math.min(...risks))]!;
}
export function chooseAction(view: MatchView, level: ComputerLevel): GameAction {
	const { drawn, orders } = view;
	if (view.turn.phase === "order" && drawn?.kind === "food") {
		return { type: "sell", side: least([1, 0], side => judge(view, level, side, [...orders, { card: drawn, side: side as Side }])) as Side };
	}
	if (view.turn.phase === "gull") {
		return { type: "turn-order", order: least(turnable(orders), index => judge(view, level, index, orders.map((order, place) => place === index ? { card: order.card, side: order.side === 0 ? 1 : 0 } : order))) };
	}
	const mayRing = orders.length > 0 && view.sellerId !== null && view.sellerId !== view.turn.seatId;
	return { type: mayRing && (view.left === 0 || judge(view, level, -1) >= caution(view)) ? "bell" : "draw" };
}
