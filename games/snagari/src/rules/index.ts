import type { ComputerLevel } from "./computer";
import { requireCondition, type Person, type Random } from "@takahuone/kit";
import { CARDS, MENU_CHOICES, type Card, type Dish, type FoodId, type Gull, type Side } from "./cards";
import { portionOf, tally, type Order, type Tally } from "./tally";

export const MIN_SEATS = 2;
export const MAX_SEATS = 6;
/** The evening ends when someone has this many points of scolding. The scoldings are worth 1, 2, 3 and so on, so at the latest the seventh ends it. */
export const LIMIT = 7;
export const LOG_LIMIT = 200;

export interface Seat { id: string; personId: string; name: string; removed: boolean; scoldings: number[]; record: SeatRecord }
/** What a seat has done, for the awards. */
export interface SeatRecord { rightBells: number; wrongBells: number; gulls: number; sold: number; guesses: number; rightGuesses: number }
export type Phase = "choose" | "order" | "gull";
export interface Turn { seatId: string; phase: Phase; lastActionAt: number }
/** A card in the kitchen. Its holder cannot see it. With two players one more card lies open, and it has no holder. */
export interface KitchenCard { seatId: string | null; card: Card }

/** What everyone saw happen. Nothing here tells about a card that is still in the kitchen. */
export type GameEvent =
	| { type: "round"; round: number; seatId: string }
	| { type: "order"; seatId: string; dish: Dish; count: number }
	| { type: "gull"; seatId: string; gull: Gull; turned: { from: { dish: Dish; count: number }; to: { dish: Dish; count: number } } | null }
	| { type: "bell"; seatId: string; scoldedId: string; points: number; short: Dish[] }
	| { type: "skip"; seatId: string }
	| { type: "removed"; seatId: string }
	| { type: "redeal" }
	| { type: "end" };
export type LoggedEvent = GameEvent & { number: number };

/** How a round ended, with everything that was hidden. */
export interface RoundResult extends Tally {
	round: number; callerId: string; sellerId: string; scoldedId: string; points: number;
	kitchen: KitchenCard[]; orders: Order[];
	/** The guesses of those who were waiting: whether they thought too much had been sold. */
	guesses: Record<string, boolean>;
}
export type EndReason = "finished" | "ended-by-host" | "too-few-players";

export interface Match {
	id: string; startedAt: number; endedAt: number | null; seats: Seat[];
	/** How well the computers play. Missing from matches stored before there was a choice. */
	computers?: ComputerLevel;
	/** The evening's foods, one for each dish. */
	menu: FoodId[];
	round: number; deck: Card[]; kitchen: KitchenCard[]; orders: Order[];
	/** The card that the player in turn has drawn and not yet dealt with. */
	drawn: Card | null;
	/** Gulls that have been drawn in this round. */
	gullsSeen: Gull[];
	/** Who took a card last, and so answers for the orders. */
	sellerId: string | null;
	guesses: Record<string, boolean>;
	turn: Turn; results: RoundResult[]; log: LoggedEvent[]; winnerSeatIds: string[]; endReason: EndReason | null;
}
export type GameAction =
	| { type: "draw" }
	| { type: "bell" }
	| { type: "sell"; side: Side }
	| { type: "turn-order"; order: number }
	/** A waiting player's secret guess about the orders as they are: `orders` is how many cards had been drawn, so a late guess is not taken for the next order. */
	| { type: "guess"; moment: string; over: boolean };

function pick<Item>(items: readonly Item[], random: Random): Item { return items[Math.min(items.length - 1, Math.floor(random() * items.length))]!; }
function shuffle<Item>(items: readonly Item[], random: Random): Item[] {
	const result = [...items];
	for (let index = result.length - 1; index > 0; index--) {
		const other = Math.min(index, Math.floor(random() * (index + 1)));
		[result[index], result[other]] = [result[other]!, result[index]!];
	}
	return result;
}
function record(match: Match, event: GameEvent): void {
	match.log.push({ ...event, number: (match.log.at(-1)?.number ?? 0) + 1 });
	if (match.log.length > LOG_LIMIT) { match.log.splice(0, match.log.length - LOG_LIMIT); }
}

export function isEnded(match: Match): boolean { return match.endReason !== null; }
export function activeSeat(match: Match): Seat { return seatById(match, match.turn.seatId); }
function liveSeats(match: Match): Seat[] { return match.seats.filter(seat => !seat.removed); }
function seatById(match: Match, seatId: string): Seat { return match.seats.find(seat => seat.id === seatId)!; }
function nextSeat(match: Match, fromSeatId: string): Seat {
	const start = match.seats.findIndex(seat => seat.id === fromSeatId);
	for (let offset = 1; offset <= match.seats.length; offset++) {
		const seat = match.seats[(start + offset) % match.seats.length]!;
		if (!seat.removed) { return seat; }
	}
	throw new Error("A running match has players.");
}
export function pointsOf(seat: Pick<Seat, "scoldings">): number { return seat.scoldings.reduce((sum, points) => sum + points, 0); }
/** Names the orders as they are now. It changes whenever a card has been dealt with. */
export function momentOf(match: Pick<Match, "round" | "orders" | "gullsSeen">): string { return `${match.round}.${match.orders.length}.${match.gullsSeen.length}`; }
export function canRing(match: Pick<Match, "orders" | "turn" | "sellerId">): boolean {
	return match.turn.phase === "choose" && match.orders.length > 0 && match.sellerId !== null && match.sellerId !== match.turn.seatId;
}

export function createMatch(id: string, people: readonly Person[], random: Random, now: number, computers: ComputerLevel = "easy"): Match {
	requireCondition(people.length >= MIN_SEATS && people.length <= MAX_SEATS, "Peliin tarvitaan 2–6 pelaajaa.");
	requireCondition(new Set(people.map(person => person.id)).size === people.length, "Pelaajat eivät saa toistua.");
	const menu = MENU_CHOICES.map(foods => pick<FoodId>(foods, random));
	const match: Match = {
		id, startedAt: now, endedAt: null, menu, computers,
		seats: people.map((person, index) => ({ id: `s${index}`, personId: person.id, name: person.name, removed: false, scoldings: [], record: { rightBells: 0, wrongBells: 0, gulls: 0, sold: 0, guesses: 0, rightGuesses: 0 } })),
		round: 0, deck: [], kitchen: [], orders: [], drawn: null, gullsSeen: [], sellerId: null, guesses: {},
		turn: { seatId: "s0", phase: "choose", lastActionAt: now }, results: [], log: [], winnerSeatIds: [], endReason: null
	};
	startRound(match, pick(match.seats, random).id, random, now);
	return match;
}
function startRound(match: Match, starterId: string, random: Random, now: number): void {
	match.round++;
	match.deck = shuffle(CARDS, random);
	const seats = liveSeats(match);
	match.kitchen = [...seats.map(seat => seat.id), ...(seats.length === 2 ? [null] : [])].map(seatId => ({ seatId, card: match.deck.pop()! }));
	match.orders = []; match.drawn = null; match.gullsSeen = []; match.sellerId = null; match.guesses = {};
	match.turn = { seatId: starterId, phase: "choose", lastActionAt: now };
	record(match, { type: "round", round: match.round, seatId: starterId });
}
function passTurn(match: Match, now: number): void { match.turn = { seatId: nextSeat(match, match.turn.seatId).id, phase: "choose", lastActionAt: now }; }
/** The card in turn has been dealt with: its player answers for the orders, and everyone may guess anew. */
function finishCard(match: Match, seat: Seat, now: number): void {
	match.drawn = null; match.sellerId = seat.id; match.guesses = {};
	passTurn(match, now);
}

/** The orders that a gull may still turn around. */
export function turnable(orders: readonly Order[]): number[] { return orders.flatMap((order, index) => order.gull ? [] : [index]); }
function draw(match: Match, seat: Seat, now: number): void {
	const card = match.deck.pop();
	requireCondition(card, "Tilauksia ei tule enää. Soita kelloa.");
	match.drawn = card;
	match.turn.lastActionAt = now;
	if (card.kind === "food") { match.turn.phase = "order"; return; }
	seat.record.gulls++;
	match.gullsSeen.push(card.gull);
	if (turnable(match.orders).length > 0) { match.turn.phase = "gull"; return; }
	// There is nothing to turn around, so the gull only lands on the counter.
	record(match, { type: "gull", seatId: seat.id, gull: card.gull, turned: null });
	finishCard(match, seat, now);
}
function sell(match: Match, seat: Seat, side: Side, now: number): void {
	const card = match.drawn;
	if (card?.kind !== "food") { throw new Error("Only a food card can be sold."); }
	match.orders.push({ card, side, seatId: seat.id });
	const { dish, count } = card.sides[side];
	seat.record.sold += count;
	record(match, { type: "order", seatId: seat.id, dish, count });
	finishCard(match, seat, now);
}
function turnOrder(match: Match, seat: Seat, index: number, now: number): void {
	const order = match.orders[index];
	requireCondition(order && !order.gull, "Tätä tilausta lokki ei voi enää kääntää.");
	const card = match.drawn;
	if (card?.kind !== "gull") { throw new Error("Only a gull turns an order around."); }
	const from = portionOf(order);
	order.side = order.side === 0 ? 1 : 0;
	order.gull = card.gull;
	record(match, { type: "gull", seatId: seat.id, gull: card.gull, turned: { from, to: portionOf(order) } });
	finishCard(match, seat, now);
}
function ring(match: Match, caller: Seat, random: Random, now: number): void {
	requireCondition(canRing(match), "Kelloa voi soittaa vasta, kun joku muu on ottanut tilauksen.");
	const counted = tally(match.orders, match.kitchen.map(entry => entry.card));
	const over = counted.short.length > 0;
	const seller = seatById(match, match.sellerId!);
	const scolded = over ? seller : caller;
	const points = match.results.length + 1;
	scolded.scoldings.push(points);
	caller.record[over ? "rightBells" : "wrongBells"]++;
	for (const [seatId, guess] of Object.entries(match.guesses)) {
		const guesser = seatById(match, seatId);
		guesser.record.guesses++;
		if (guess === over) { guesser.record.rightGuesses++; }
	}
	match.results.push({
		...counted, round: match.round, callerId: caller.id, sellerId: seller.id, scoldedId: scolded.id, points,
		kitchen: match.kitchen, orders: match.orders, guesses: match.guesses
	});
	record(match, { type: "bell", seatId: caller.id, scoldedId: scolded.id, points, short: counted.short });
	if (pointsOf(scolded) >= LIMIT) {
		match.winnerSeatIds = standings(match).filter((seat, _index, all) => compareSeats(seat, all[0]!) === 0).map(seat => seat.id);
		finish(match, "finished", now);
		return;
	}
	startRound(match, nextSeat(match, scolded.id).id, random, now);
}
function finish(match: Match, reason: EndReason, now: number): void {
	match.endReason = reason; match.endedAt = now;
	record(match, { type: "end" });
}
function compareSeats(a: Seat, b: Seat): number { return pointsOf(a) - pointsOf(b) || a.scoldings.length - b.scoldings.length; }
/** The players still in the match, best first: the fewest points, then the fewest scoldings. */
export function standings(match: Match): Seat[] { return liveSeats(match).sort(compareSeats); }

export function applyAction(original: Match, seatId: string, action: GameAction, random: Random, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	requireCondition(original.seats.some(seat => seat.id === seatId && !seat.removed), "Et ole tässä pelissä.");
	const match = structuredClone(original);
	const seat = seatById(match, seatId);
	if (action.type === "guess") {
		requireCondition(match.turn.seatId !== seatId, "Nyt on sinun vuorosi. Soita kelloa, jos siltä tuntuu.");
		requireCondition(match.orders.length > 0 && action.moment === momentOf(match), "Tilaukset ehtivät muuttua. Veikkaa uudelleen.");
		match.guesses[seatId] = action.over;
		return match;
	}
	requireCondition(match.turn.seatId === seatId, "Ei ole sinun vuorosi.");
	const { phase } = match.turn;
	if (action.type === "sell") {
		requireCondition(phase === "order", "Sinulla ei ole tilausta valittavana.");
		sell(match, seat, action.side, now);
	}
	else if (action.type === "turn-order") {
		requireCondition(phase === "gull", "Lokki ei ole nyt tiskillä.");
		turnOrder(match, seat, action.order, now);
	}
	else {
		requireCondition(phase === "choose", phase === "order" ? "Päätä ensin, kumman tilauksen otat." : "Valitse ensin, minkä tilauksen lokki sotkee.");
		if (action.type === "draw") { draw(match, seat, now); }
		else { ring(match, seat, random, now); }
	}
	return match;
}

/** Starts the round over without scolding anyone. The scolding keeps its value for the new round. */
function redeal(match: Match, starterId: string, random: Random, now: number): void {
	record(match, { type: "redeal" });
	match.round--;
	startRound(match, starterId, random, now);
}
/** Host skips the active player. A drawn card is dealt with for them, the smaller order first; otherwise the turn passes and the last seller still answers for the orders. */
export function skipTurn(original: Match, random: Random, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	const seat = activeSeat(match);
	record(match, { type: "skip", seatId: seat.id });
	if (match.turn.phase === "order") { sell(match, seat, 0, now); }
	else if (match.turn.phase === "gull") { turnOrder(match, seat, turnable(match.orders)[0]!, now); }
	else if (match.deck.length === 0) { redeal(match, nextSeat(match, seat.id).id, random, now); }
	else { passTurn(match, now); }
	return match;
}
/** Takes a player out. Their card leaves the kitchen, so the round is dealt again. */
export function removeSeat(original: Match, seatId: string, random: Random, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	const seat = match.seats.find(candidate => candidate.id === seatId && !candidate.removed);
	requireCondition(seat, "Pelaajaa ei ole pelissä.");
	seat.removed = true;
	record(match, { type: "removed", seatId });
	if (liveSeats(match).length < MIN_SEATS) { finish(match, "too-few-players", now); return match; }
	redeal(match, match.turn.seatId === seatId ? nextSeat(match, seatId).id : match.turn.seatId, random, now);
	return match;
}
export function endMatch(original: Match, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	finish(match, "ended-by-host", now);
	return match;
}
