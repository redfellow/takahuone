import { requireCondition, type Person, type Random } from "@takahuone/kit";
import { EMPTY_TALLY, type Tally } from "./achievements";

export const MIN_SEATS = 2;
export const MAX_SEATS = 6;
/** How many events the match log keeps; older ones are dropped. */
export const LOG_LIMIT = 200;

export const SUITS = ["birch", "tar", "eucalyptus"] as const;
export type Suit = typeof SUITS[number];
export const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type Rank = typeof RANKS[number];
const TOP_RANK = 10;
/** The highest number that a new pile, or the card after a 10, may be claimed as. */
const TOP_START = 3;

/** A wild card has every value of one trait, "any", and lacks the other, null. It is always wrong in the trait it lacks. */
export interface Card { id: number; suit: Suit | "any" | null; rank: Rank | "any" | null }
export interface Claim { suit: Suit; rank: Rank }
/** What a challenger says is wrong. Only that is checked. */
export type Trait = "rank" | "suit";

export const MODES = ["full", "short"] as const;
export type Mode = typeof MODES[number];
/** The numbers of the game. A match carries its own copy, so a saved match finishes under the rules it started with. */
export interface Rules {
	/** Copies of each numbered card, and cards of each kind of wild. */
	readonly copies: number; readonly wilds: number;
	readonly handSize: number; readonly penalty: number; readonly trophies: number; readonly trophiesToWin: number; readonly trophyPoints: number;
	/** How long the next player must wait after a card, so that everybody has time to challenge it. */
	readonly pauseMs: number;
}
const BASE = { handSize: 6, penalty: 2, trophies: 3, trophiesToWin: 2, trophyPoints: 10, pauseMs: 3000 } as const;
export const RULES: Readonly<Record<Mode, Rules>> = {
	full: { ...BASE, copies: 3, wilds: 5 },
	short: { ...BASE, copies: 2, wilds: 3 }
};
/** How many cards can be drawn before the stove goes out, by mode and number of players from two to six. Chosen by simulating matches; see the design of the OpenSpec change. */
const DRAWS: Readonly<Record<Mode, readonly number[]>> = {
	full: [44, 46, 48, 50, 52],
	short: [20, 22, 24, 26, 28]
};
export function drawsFor(mode: Mode, players: number): number { return DRAWS[mode][Math.max(0, Math.min(players, MAX_SEATS) - MIN_SEATS)]!; }
export function deckSize(mode: Mode): number { return SUITS.length * RANKS.length * RULES[mode].copies + 2 * RULES[mode].wilds; }

export interface Seat { id: string; personId: string; name: string; removed: boolean; hand: Card[]; won: number; trophies: number; /** Missing from matches that began before there were achievements. */ tally?: Tally }
export interface Played { card: Card; claim: Claim; seatId: string }
/** Who may play next. `openAt` is when the pause after the latest card ends. */
export interface Turn { seatId: string; lastActionAt: number; openAt: number }

/** What everyone saw happen. A real card is only in a challenge, which turns it face up. */
export type GameEvent =
	| { type: "start"; seatId: string }
	| { type: "play"; seatId: string; claim: Claim; last: boolean }
	| { type: "pass"; seatId: string; drew: number }
	| { type: "accept"; seatId: string }
	| { type: "challenge"; seatId: string; targetId: string; trait: Trait; claim: Claim; card: Card; winnerId: string; cards: number; drew: number }
	| { type: "trophy"; seatId: string; drew: number }
	| { type: "skip"; seatId: string; drew: number }
	| { type: "removed"; seatId: string }
	| { type: "end"; reason: EndReason };
export type LoggedEvent = GameEvent & { number: number };
/** `stove`: the draw deck reached the end card. `trophies`: the last trophy was taken. `champion`: somebody took their second trophy and won outright. */
export type EndReason = "stove" | "trophies" | "champion" | "ended-by-host" | "too-few-players";

export interface Match {
	id: string; startedAt: number; endedAt: number | null; mode: Mode; rules: Rules; seats: Seat[];
	/** The cards that can still be drawn; the stove goes out when there are none. */
	deck: Card[]; fullDeck: number;
	pile: Played[];
	/** Set when the top card can no longer be challenged: everyone let it be, or its player is gone. */
	settled: boolean;
	/** Set while somebody's last card waits for the others: who has yet to answer. */
	lastCard: { waiting: string[] } | null;
	turn: Turn; log: LoggedEvent[]; winnerSeatIds: string[]; endReason: EndReason | null;
}
export type GameAction =
	| { type: "play"; card: number; claim: Claim }
	| { type: "pass" }
	| { type: "challenge"; trait: Trait }
	| { type: "accept" };

function shuffle<T>(items: readonly T[], random: Random): T[] {
	const result = [...items];
	for (let index = result.length - 1; index > 0; index--) {
		const other = Math.min(index, Math.floor(random() * (index + 1)));
		[result[index], result[other]] = [result[other]!, result[index]!];
	}
	return result;
}
/** Every card of a mode, in a fixed order. */
export function allCards(rules: Rules): Omit<Card, "id">[] {
	return [
		...SUITS.flatMap(suit => RANKS.flatMap(rank => Array.from({ length: rules.copies }, () => ({ suit, rank })))),
		...Array.from({ length: rules.wilds }, () => ({ suit: "any" as const, rank: null })),
		...Array.from({ length: rules.wilds }, () => ({ suit: null, rank: "any" as const }))
	];
}
export function isRight(card: Card, claim: Claim, trait: Trait): boolean { return card[trait] === "any" || card[trait] === claim[trait]; }
/** The suits and numbers that may be claimed on top of `claim`, or in a new pile when it is null. */
export function legalClaims(claim: Claim | null): { suits: readonly Suit[]; ranks: readonly Rank[] } {
	if (claim === null) { return { suits: SUITS, ranks: RANKS.filter(rank => rank <= TOP_START) }; }
	return { suits: [claim.suit], ranks: RANKS.filter(rank => claim.rank === TOP_RANK ? rank <= TOP_START : rank > claim.rank) };
}
export function isLegal(claim: Claim, top: Claim | null): boolean {
	const { suits, ranks } = legalClaims(top);
	return suits.includes(claim.suit) && ranks.includes(claim.rank);
}

function record(match: Match, event: GameEvent): void {
	match.log.push({ ...event, number: (match.log.at(-1)?.number ?? 0) + 1 });
	if (match.log.length > LOG_LIMIT) { match.log.splice(0, match.log.length - LOG_LIMIT); }
}
export function isEnded(match: Match): boolean { return match.endReason !== null; }
/** Counts what a seat does for the achievements. */
function count(seat: Seat, changes: Partial<Tally>): void {
	seat.tally ??= { ...EMPTY_TALLY };
	for (const key of Object.keys(changes) as (keyof Tally)[]) { seat.tally[key] += changes[key]!; }
}
function isTrue({ card, claim }: Pick<Played, "card" | "claim">): boolean { return isRight(card, claim, "rank") && isRight(card, claim, "suit"); }
function seatById(match: Match, seatId: string): Seat { return match.seats.find(seat => seat.id === seatId)!; }
function liveSeats(match: Match): Seat[] { return match.seats.filter(seat => !seat.removed); }
/** The player the match waits for: while a last card is open, the first one who has yet to answer. */
export function activeSeat(match: Match): Seat { return seatById(match, match.lastCard?.waiting[0] ?? match.turn.seatId); }
/** The live seats after `seatId` in turn order, the seat itself left out. */
function seatsAfter(match: Match, seatId: string): Seat[] {
	const start = match.seats.findIndex(seat => seat.id === seatId);
	return [...match.seats.slice(start + 1), ...match.seats.slice(0, start)].filter(seat => !seat.removed);
}
function draw(match: Match, seat: Seat, count: number): number {
	const cards = match.deck.splice(0, count);
	seat.hand.push(...cards);
	return cards.length;
}
export function scoreOf(seat: { won: number; trophies: number }, cards: number, rules: Rules): number { return seat.won + seat.trophies * rules.trophyPoints - cards; }

export function createMatch(id: string, people: readonly Person[], random: Random, now: number, mode: Mode = "full"): Match {
	requireCondition(people.length >= MIN_SEATS && people.length <= MAX_SEATS, "Peliin tarvitaan 2–6 pelaajaa.");
	requireCondition(new Set(people.map(person => person.id)).size === people.length, "Pelaajat eivät saa toistua.");
	const rules = structuredClone(RULES[mode]);
	const first = Math.min(people.length - 1, Math.floor(random() * people.length));
	// The ids are given after shuffling, so that they tell nothing about the cards.
	const cards = shuffle(allCards(rules), random).map((card, index): Card => ({ ...card, id: index }));
	const seats = people.map((person, index): Seat => ({ id: `s${index}`, personId: person.id, name: person.name, removed: false, hand: cards.splice(0, rules.handSize), won: 0, trophies: 0, tally: { ...EMPTY_TALLY } }));
	const deck = cards.slice(0, drawsFor(mode, people.length));
	const match: Match = {
		id, startedAt: now, endedAt: null, mode, rules, seats, deck, fullDeck: deck.length, pile: [], settled: false, lastCard: null,
		turn: { seatId: `s${first}`, lastActionAt: now, openAt: now }, log: [], winnerSeatIds: [], endReason: null
	};
	record(match, { type: "start", seatId: match.turn.seatId });
	return match;
}

function finish(match: Match, reason: EndReason, now: number, winnerSeatIds: string[]): void {
	match.endReason = reason; match.endedAt = now; match.lastCard = null; match.winnerSeatIds = winnerSeatIds;
	record(match, { type: "end", reason });
}
function finishByScore(match: Match, reason: EndReason, now: number): void {
	const scores = liveSeats(match).map(seat => ({ id: seat.id, score: scoreOf(seat, seat.hand.length, match.rules) }));
	const best = Math.max(...scores.map(entry => entry.score));
	finish(match, reason, now, scores.filter(entry => entry.score === best).map(entry => entry.id));
}
/** The last thing in every action: the match ends when the end card has come to the top of the draw deck. */
function checkStove(match: Match, now: number): void {
	if (!isEnded(match) && match.deck.length === 0) { finishByScore(match, "stove", now); }
}
function startTurn(match: Match, seatId: string, now: number, pauseMs = 0): void { match.turn = { seatId, lastActionAt: now, openAt: now + pauseMs }; }

/** Gives a trophy, and new cards unless it ended the match. `before` runs between the two. */
function takeTrophy(match: Match, seat: Seat, now: number, before: () => void = function () {}): void {
	seat.trophies++;
	const champion = seat.trophies >= match.rules.trophiesToWin;
	const taken = liveSeats(match).reduce((sum, other) => sum + other.trophies, 0);
	if (champion || taken >= match.rules.trophies) {
		record(match, { type: "trophy", seatId: seat.id, drew: 0 });
		if (champion) { finish(match, "champion", now, [seat.id]); }
		else { finishByScore(match, "trophies", now); }
		return;
	}
	before();
	record(match, { type: "trophy", seatId: seat.id, drew: draw(match, seat, match.rules.handSize) });
}

function play(match: Match, seat: Seat, cardId: number, claim: Claim, now: number): void {
	const index = seat.hand.findIndex(card => card.id === cardId);
	requireCondition(index >= 0, "Sinulla ei ole tätä korttia.");
	requireCondition(isLegal(claim, match.pile.at(-1)?.claim ?? null), "Näin ei voi nyt väittää.");
	const [card] = seat.hand.splice(index, 1);
	match.pile.push({ card: card!, claim: { suit: claim.suit, rank: claim.rank }, seatId: seat.id });
	match.settled = false;
	count(seat, { plays: 1, lies: isTrue({ card: card!, claim }) ? 0 : 1 });
	const last = seat.hand.length === 0;
	record(match, { type: "play", seatId: seat.id, claim: { suit: claim.suit, rank: claim.rank }, last });
	const others = seatsAfter(match, seat.id);
	if (last) { match.lastCard = { waiting: others.map(other => other.id) }; }
	// With two players the next one is the only one who can challenge, so there is nobody to wait for.
	startTurn(match, others[0]!.id, now, last || others.length < 2 ? 0 : match.rules.pauseMs);
}
function pass(match: Match, seat: Seat, now: number, type: "pass" | "skip" = "pass"): void {
	if (type === "pass") { count(seat, { passes: 1 }); }
	record(match, { type, seatId: seat.id, drew: draw(match, seat, 1) });
	startTurn(match, seatsAfter(match, seat.id)[0]!.id, now);
}
/** The last card stands when everyone has let it be. The pile stays, and the next player goes on from it. */
function settleLastCard(match: Match, now: number): void {
	if (!match.lastCard || match.lastCard.waiting.length > 0) { return; }
	match.lastCard = null; match.settled = true;
	match.turn.lastActionAt = now; match.turn.openAt = now;
	const top = match.pile.at(-1)!;
	const seat = seatById(match, top.seatId);
	if (!isTrue(top)) { count(seat, { stolenTrophies: 1 }); }
	takeTrophy(match, seat, now);
}
function accept(match: Match, seat: Seat, now: number): void {
	const { lastCard } = match;
	requireCondition(lastCard, "Nyt ei ole viimeistä korttia hyväksyttävänä.");
	requireCondition(lastCard.waiting.includes(seat.id), "Olet jo vastannut.");
	lastCard.waiting = lastCard.waiting.filter(id => id !== seat.id);
	match.turn.lastActionAt = now;
	record(match, { type: "accept", seatId: seat.id });
	settleLastCard(match, now);
}
/** Whether this seat may challenge the top card now. */
export function canChallenge(match: Pick<Match, "settled" | "endReason"> & { pile: readonly { seatId: string }[] }, seatId: string): boolean {
	const top = match.pile.at(-1);
	return match.endReason === null && top !== undefined && !match.settled && top.seatId !== seatId;
}
function challenge(match: Match, seat: Seat, trait: Trait, now: number): void {
	const top = match.pile.at(-1);
	requireCondition(top && !match.settled, "Pöydässä ei ole korttia, jota voisi epäillä.");
	requireCondition(top.seatId !== seat.id, "Omaa korttia ei voi epäillä.");
	const target = seatById(match, top.seatId);
	const right = isRight(top.card, top.claim, trait);
	const [winner, loser] = right ? [target, seat] : [seat, target];
	const cards = match.pile.length;
	const wasLast = match.lastCard !== null;
	winner.won += cards;
	const lied = !isTrue(top);
	count(seat, right ? { wrongDoubts: 1 } : { rightDoubts: 1 });
	count(target, right ? { escapes: lied ? 1 : 0, stolenTrophies: lied && wasLast ? 1 : 0 } : { caught: 1, fumbles: wasLast ? 1 : 0 });
	count(winner, { biggestPile: Math.max(0, cards - (winner.tally?.biggestPile ?? 0)) });
	match.pile = []; match.lastCard = null; match.settled = false;
	const { rules } = match;
	function punish(): void {
		record(match, { type: "challenge", seatId: seat.id, targetId: target.id, trait, claim: top!.claim, card: top!.card, winnerId: winner.id, cards, drew: draw(match, loser, rules.penalty) });
	}
	startTurn(match, loser.id, now);
	if (wasLast && right) {
		const ends = target.trophies + 1 >= rules.trophiesToWin || liveSeats(match).reduce((sum, other) => sum + other.trophies, 0) + 1 >= rules.trophies;
		// A trophy that ends the match ends it at once, before the loser draws.
		if (ends) { record(match, { type: "challenge", seatId: seat.id, targetId: target.id, trait, claim: top.claim, card: top.card, winnerId: winner.id, cards, drew: 0 }); }
		takeTrophy(match, target, now, punish);
	}
	else { punish(); }
}

export function applyAction(original: Match, seatId: string, action: GameAction, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	requireCondition(original.seats.some(seat => seat.id === seatId && !seat.removed), "Et ole tässä pelissä.");
	const match = structuredClone(original);
	const seat = seatById(match, seatId);
	if (action.type === "challenge") { challenge(match, seat, action.trait, now); }
	else if (action.type === "accept") { accept(match, seat, now); }
	else {
		requireCondition(match.lastCard === null, "Odota: kaikki päättävät ensin, epäilevätkö he viimeistä korttia.");
		requireCondition(match.turn.seatId === seatId, "Ei ole sinun vuorosi.");
		requireCondition(now >= match.turn.openAt, "Odota hetki: muut saavat ensin epäillä korttia.");
		if (action.type === "play") { play(match, seat, action.card, action.claim, now); }
		else { pass(match, seat, now); }
	}
	checkStove(match, now);
	return match;
}

/** Host skips the player the match waits for: they pass, or let the last card be. */
export function skipTurn(original: Match, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	requireCondition(original.lastCard !== null || now >= original.turn.openAt, "Odota hetki: muut saavat ensin epäillä korttia.");
	const match = structuredClone(original);
	const seat = activeSeat(match);
	if (match.lastCard) { accept(match, seat, now); }
	else { pass(match, seat, now, "skip"); }
	checkStove(match, now);
	return match;
}

/** Takes a player out with their cards, points and trophies. A card of theirs on top of the pile stays but can no longer be challenged. */
export function removeSeat(original: Match, seatId: string, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	const seat = match.seats.find(candidate => candidate.id === seatId && !candidate.removed);
	requireCondition(seat, "Pelaajaa ei ole pelissä.");
	const next = seatsAfter(match, seatId)[0]!;
	seat.removed = true; seat.hand = []; seat.won = 0; seat.trophies = 0;
	record(match, { type: "removed", seatId });
	if (liveSeats(match).length < MIN_SEATS) { finish(match, "too-few-players", now, []); return match; }
	if (match.turn.seatId === seatId) { startTurn(match, next.id, now, Math.max(0, match.turn.openAt - now)); }
	if (match.pile.at(-1)?.seatId === seatId) {
		match.settled = true; match.lastCard = null; match.turn.openAt = now;
	}
	else if (match.lastCard) {
		match.lastCard.waiting = match.lastCard.waiting.filter(id => id !== seatId);
		settleLastCard(match, now);
		checkStove(match, now);
	}
	return match;
}

export function endMatch(original: Match, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	finish(match, "ended-by-host", now, []);
	return match;
}
