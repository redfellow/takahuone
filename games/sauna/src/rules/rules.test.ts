import { describe, expect, it } from "vitest";
import { GameError } from "@takahuone/kit";
import { EMPTY_TALLY, type AwardKey, type Tally } from "./achievements";
import { chooseResponse, chooseTurn } from "./computer";
import { activeSeat, allCards, applyAction, canChallenge, createMatch, deckSize, drawsFor, endMatch, isEnded, isLegal, isRight, legalClaims, MODES, removeSeat, RULES, skipTurn, type Card, type Claim, type GameAction, type Match, type Mode } from "./index";
import { viewFor } from "./view";

const PAUSE = RULES.full.pauseMs;
function people(count: number): { id: string; name: string }[] { return Array.from({ length: count }, (_, index) => ({ id: `p${index}`, name: `Pelaaja ${index}` })); }
function seeded(seed: number): () => number {
	let state = seed;
	return function () { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; };
}
function card(suit: Card["suit"], rank: Card["rank"], id = 900): Card { return { id, suit, rank }; }
function claim(suit: Claim["suit"], rank: Claim["rank"]): Claim { return { suit, rank }; }
/** A match in which s0 starts and every hand is known: the seat's cards get the ids 100, 101… for s0, 200… for s1. */
function table(hands: [Card["suit"], Card["rank"]][][], change: Partial<Match> = {}): Match {
	const match = createMatch("m", people(hands.length), () => 0, 0);
	hands.forEach(function (cards, seat) { match.seats[seat]!.hand = cards.map(([suit, rank], index) => card(suit, rank, (seat + 1) * 100 + index)); });
	return { ...match, ...change };
}
function play(match: Match, seat: number, cardId: number, said: Claim, now: number): Match { return applyAction(match, `s${seat}`, { type: "play", card: cardId, claim: said }, now); }
const TWO: [Card["suit"], Card["rank"]][] = [["birch", 2], ["tar", 7]];
function last(match: Match): Match["log"][number] { return match.log.at(-1)!; }

describe("the deck", function () {
	it.each([["full", 100, 3, 5], ["short", 66, 2, 3]] as const)("has the cards of the %s mode", function (mode, size, copies, wilds) {
		const cards = allCards(RULES[mode]);
		expect(cards).toHaveLength(size);
		expect(deckSize(mode)).toBe(size);
		for (const suit of ["birch", "tar", "eucalyptus"] as const) { for (let rank = 1; rank <= 10; rank++) { expect(cards.filter(each => each.suit === suit && each.rank === rank)).toHaveLength(copies); } }
		expect(cards.filter(each => each.suit === "any" && each.rank === null)).toHaveLength(wilds);
		expect(cards.filter(each => each.suit === null && each.rank === "any")).toHaveLength(wilds);
	});
	it("deals six cards each and has enough cards above the end of the deck for every table", function () {
		for (const mode of MODES) {
			for (let count = 2; count <= 6; count++) {
				const match = createMatch("m", people(count), seeded(count), 5, mode);
				expect(match.seats.map(seat => seat.hand.length)).toEqual(Array(count).fill(6));
				expect(match.deck).toHaveLength(drawsFor(mode, count));
				expect(new Set([...match.deck, ...match.seats.flatMap(seat => seat.hand)].map(each => each.id)).size).toBe(count * 6 + drawsFor(mode, count));
			}
		}
	});
	it("refuses too small, too big and repeated groups", function () {
		for (const group of [people(1), people(7), [...people(1), ...people(1)]]) { expect(() => createMatch("m", group, Math.random, 0)).toThrow(GameError); }
	});
});

describe("claims", function () {
	it("starts a pile with 1–3 in any suit", function () {
		expect(legalClaims(null)).toEqual({ suits: ["birch", "tar", "eucalyptus"], ranks: [1, 2, 3] });
	});
	it("then rises in the same suit, and after a 10 comes 1–3 of it", function () {
		expect(legalClaims(claim("tar", 7))).toEqual({ suits: ["tar"], ranks: [8, 9, 10] });
		expect(legalClaims(claim("tar", 10))).toEqual({ suits: ["tar"], ranks: [1, 2, 3] });
		expect(isLegal(claim("tar", 7), claim("tar", 7))).toBe(false);
		expect(isLegal(claim("birch", 8), claim("tar", 7))).toBe(false);
		expect(isLegal(claim("birch", 1), claim("tar", 10))).toBe(false);
	});
	it("are checked by the server, whatever the card is, and a refusal changes nothing", function () {
		const match = table([TWO, TWO]);
		const before = structuredClone(match);
		expect(() => play(match, 0, 100, claim("birch", 4), 0)).toThrow("Näin ei voi nyt väittää.");
		expect(() => play(match, 0, 200, claim("birch", 1), 0)).toThrow("Sinulla ei ole tätä korttia.");
		expect(() => play(match, 1, 200, claim("birch", 1), 0)).toThrow("Ei ole sinun vuorosi.");
		expect(match).toEqual(before);
		const next = play(match, 0, 101, claim("eucalyptus", 3), 0);
		expect(next.pile).toEqual([{ card: card("tar", 7, 101), claim: claim("eucalyptus", 3), seatId: "s0" }]);
		expect(next.turn.seatId).toBe("s1");
		expect(match).toEqual(before);
	});
});

describe("a challenge", function () {
	it("checks only the named trait, and a wild card is always wrong in the one it lacks", function () {
		const said = claim("birch", 2);
		expect([isRight(card("birch", 5), said, "suit"), isRight(card("birch", 5), said, "rank")]).toEqual([true, false]);
		expect([isRight(card("tar", 2), said, "suit"), isRight(card("tar", 2), said, "rank")]).toEqual([false, true]);
		expect([isRight(card("any", null), said, "suit"), isRight(card("any", null), said, "rank")]).toEqual([true, false]);
		expect([isRight(card(null, "any"), said, "suit"), isRight(card(null, "any"), said, "rank")]).toEqual([false, true]);
	});
	it("gives the pile to a challenger who is right, and the liar draws two and starts the next pile", function () {
		const start = table([TWO, TWO, TWO]);
		const match = applyAction(play(start, 0, 101, claim("tar", 3), 0), "s2", { type: "challenge", trait: "rank" }, 10);
		expect(match.seats.map(seat => seat.won)).toEqual([0, 0, 1]);
		expect(match.seats.map(seat => seat.hand.length)).toEqual([3, 2, 2]);
		expect(match.deck).toHaveLength(start.deck.length - 2);
		expect(match.pile).toEqual([]);
		expect(match.turn).toEqual({ seatId: "s0", lastActionAt: 10, openAt: 10 });
		expect(last(match)).toMatchObject({ type: "challenge", seatId: "s2", targetId: "s0", winnerId: "s2", trait: "rank", cards: 1, drew: 2, card: { suit: "tar", rank: 7 } });
	});
	it("gives the pile to the player of the card when the named trait is right, although the other one is a lie", function () {
		const match = applyAction(play(table([TWO, TWO, TWO]), 0, 101, claim("tar", 3), 0), "s2", { type: "challenge", trait: "suit" }, 10);
		expect(match.seats.map(seat => seat.won)).toEqual([1, 0, 0]);
		expect(match.seats.map(seat => seat.hand.length)).toEqual([1, 2, 4]);
		expect(match.turn.seatId).toBe("s2");
	});
	it("can still be made after a pass, by anyone but the card's own player", function () {
		let match = play(table([TWO, TWO, TWO]), 0, 100, claim("birch", 1), 0);
		match = applyAction(match, "s1", { type: "pass" }, PAUSE);
		expect(match.turn.seatId).toBe("s2");
		expect(() => applyAction(match, "s0", { type: "challenge", trait: "rank" }, PAUSE)).toThrow("Omaa korttia ei voi epäillä.");
		expect(applyAction(match, "s1", { type: "challenge", trait: "rank" }, PAUSE).seats[1]!.won).toBe(1);
	});
	it("needs a card to challenge", function () {
		expect(() => applyAction(table([TWO, TWO]), "s1", { type: "challenge", trait: "rank" }, 0)).toThrow("Pöydässä ei ole korttia");
	});
});

describe("the pause", function () {
	it("holds the next card and the next pass back, but not a challenge", function () {
		const match = play(table([TWO, TWO, TWO]), 0, 100, claim("birch", 2), 1000);
		expect(match.turn.openAt).toBe(1000 + PAUSE);
		const tooSoon = 999 + PAUSE;
		expect(() => play(match, 1, 200, claim("birch", 3), tooSoon)).toThrow("Odota hetki");
		expect(() => applyAction(match, "s1", { type: "pass" }, tooSoon)).toThrow("Odota hetki");
		expect(() => skipTurn(match, tooSoon)).toThrow("Odota hetki");
		expect(applyAction(match, "s2", { type: "challenge", trait: "rank" }, 1001).pile).toEqual([]);
		expect(play(match, 1, 200, claim("birch", 3), 1000 + PAUSE).pile).toHaveLength(2);
	});
	it("does not follow a pass, a challenge or a card in a game of two", function () {
		const passed = applyAction(play(table([TWO, TWO, TWO]), 0, 100, claim("birch", 2), 0), "s1", { type: "pass" }, PAUSE);
		expect(passed.turn.openAt).toBe(PAUSE);
		expect(play(table([TWO, TWO]), 0, 100, claim("birch", 2), 7).turn.openAt).toBe(7);
	});
});

describe("a pass", function () {
	it("draws one card, also when there is no pile", function () {
		const match = applyAction(table([TWO, TWO]), "s0", { type: "pass" }, 0);
		expect(match.seats[0]!.hand).toHaveLength(3);
		expect(match.turn.seatId).toBe("s1");
		expect(last(match)).toMatchObject({ type: "pass", seatId: "s0", drew: 1 });
	});
});

describe("the last card", function () {
	const ONE: [Card["suit"], Card["rank"]][] = [["birch", 2]];
	function lastPlayed(change: Partial<Match> = {}): Match { return play(table([ONE, TWO, TWO], change), 0, 100, claim("birch", 2), 0); }
	it("stops the game until everyone else has answered, in any order", function () {
		let match = lastPlayed();
		expect(match.lastCard).toEqual({ waiting: ["s1", "s2"] });
		expect(activeSeat(match).id).toBe("s1");
		for (const action of [{ type: "pass" }, { type: "play", card: 200, claim: claim("birch", 3) }] as GameAction[]) { expect(() => applyAction(match, "s1", action, 60000)).toThrow("kaikki päättävät ensin"); }
		expect(() => applyAction(match, "s0", { type: "accept" }, 1)).toThrow("Olet jo vastannut.");
		match = applyAction(match, "s2", { type: "accept" }, 1);
		expect(activeSeat(match).id).toBe("s1");
		expect(() => applyAction(match, "s2", { type: "accept" }, 1)).toThrow("Olet jo vastannut.");
		match = applyAction(match, "s1", { type: "accept" }, 2);
		expect(match.seats[0]).toMatchObject({ trophies: 1 });
		expect(match.seats[0]!.hand).toHaveLength(6);
		// The pile stays, its top card is settled, and the next player goes on from the claim.
		expect(match.pile).toHaveLength(1);
		expect(match.turn).toEqual({ seatId: "s1", lastActionAt: 2, openAt: 2 });
		expect(canChallenge(match, "s2")).toBe(false);
		expect(() => applyAction(match, "s2", { type: "challenge", trait: "rank" }, 3)).toThrow();
		expect(canChallenge(play(match, 1, 200, claim("birch", 3), 3), "s2")).toBe(true);
	});
	it("can still be challenged by someone who already let it be", function () {
		const match = applyAction(lastPlayed(), "s1", { type: "accept" }, 1);
		expect(applyAction(match, "s1", { type: "challenge", trait: "suit" }, 2).seats[0]!.trophies).toBe(1);
	});
	it("brings the pile and a trophy when it is challenged in vain", function () {
		const match = applyAction(lastPlayed(), "s2", { type: "challenge", trait: "rank" }, 5);
		expect(match.seats.map(({ won, trophies, hand }) => [won, trophies, hand.length])).toEqual([[1, 1, 6], [0, 0, 2], [0, 0, 4]]);
		expect(match.lastCard).toBeNull();
		expect(match.turn.seatId).toBe("s2");
		expect(match.log.slice(-2).map(event => event.type)).toEqual(["challenge", "trophy"]);
	});
	it("goes on as usual when the challenge is right", function () {
		const match = applyAction(play(table([[["tar", 9]], TWO, TWO]), 0, 100, claim("birch", 2), 0), "s1", { type: "challenge", trait: "suit" }, 5);
		expect(match.seats.map(({ won, trophies, hand }) => [won, trophies, hand.length])).toEqual([[0, 0, 2], [1, 0, 2], [0, 0, 2]]);
		expect(match.lastCard).toBeNull();
		expect(match.turn.seatId).toBe("s0");
	});
	it("takes no answer when there is no last card", function () {
		expect(() => applyAction(play(table([TWO, TWO]), 0, 100, claim("birch", 2), 0), "s1", { type: "accept" }, 1)).toThrow("viimeistä korttia");
	});
	it("is let be by a player whom the host skips", function () {
		const match = skipTurn(skipTurn(lastPlayed(), 1), 2);
		expect(match.seats[0]!.trophies).toBe(1);
	});
});

describe("the end", function () {
	const ONE: [Card["suit"], Card["rank"]][] = [["birch", 2]];
	function withTrophies(trophies: number[], won: number[] = []): Match {
		const match = table([ONE, TWO, TWO]);
		match.seats.forEach(function (seat, index) { seat.trophies = trophies[index] ?? 0; seat.won = won[index] ?? 0; });
		return play(match, 0, 100, claim("birch", 2), 0);
	}
	it("comes at once with a second trophy, whose taker wins whatever the points are", function () {
		const match = applyAction(withTrophies([1, 0, 0], [0, 80, 0]), "s1", { type: "challenge", trait: "rank" }, 9);
		expect(match).toMatchObject({ endReason: "champion", endedAt: 9, winnerSeatIds: ["s0"], lastCard: null });
		// Nobody draws any more.
		expect(match.seats.map(seat => seat.hand.length)).toEqual([0, 2, 2]);
	});
	it("comes with the third trophy, and then the points decide", function () {
		let match = withTrophies([0, 1, 1], [0, 8, 30]);
		for (const seat of ["s1", "s2"]) { match = applyAction(match, seat, { type: "accept" }, 1); }
		// 0 + 10 − 0, 8 + 10 − 2 and 30 + 10 − 2.
		expect(viewFor(match, "p0").seats.map(seat => seat.score)).toEqual([10, 16, 38]);
		expect(match).toMatchObject({ endReason: "trophies", winnerSeatIds: ["s2"] });
	});
	it("comes when the last card above the end of the deck is drawn, and nobody draws more than there is", function () {
		const match = table([TWO, TWO, TWO]);
		match.deck = [card("tar", 1, 1)];
		const passed = applyAction(match, "s0", { type: "pass" }, 3);
		expect(passed).toMatchObject({ endReason: "stove", winnerSeatIds: ["s1", "s2"] });
		const lost = applyAction(play(match, 0, 100, claim("tar", 2), 0), "s1", { type: "challenge", trait: "suit" }, 3);
		expect(lost.seats.map(seat => seat.hand.length)).toEqual([2, 2, 2]);
		expect(lost).toMatchObject({ endReason: "stove", winnerSeatIds: ["s1"] });
		expect(last(lost)).toMatchObject({ type: "end", reason: "stove" });
	});
	it("can come while a trophy's new cards are drawn, and the trophy counts", function () {
		const match = withTrophies([0, 0, 0]);
		match.deck = match.deck.slice(0, 4);
		const ended = applyAction(applyAction(match, "s1", { type: "accept" }, 1), "s2", { type: "accept" }, 1);
		expect(ended.seats[0]!.hand).toHaveLength(4);
		expect(ended).toMatchObject({ endReason: "stove", winnerSeatIds: ["s0"] });
	});
	it("refuses every action afterwards", function () {
		const match = endMatch(table([TWO, TWO]), 4);
		expect(match).toMatchObject({ endReason: "ended-by-host", winnerSeatIds: [], endedAt: 4 });
		expect(() => applyAction(match, "s0", { type: "pass" }, 5)).toThrow("Peli on jo päättynyt.");
		expect(() => skipTurn(match, 5)).toThrow();
		expect(() => removeSeat(match, "s0", 5)).toThrow();
		expect(() => endMatch(match, 5)).toThrow();
	});
});

describe("a departure", function () {
	const ONE: [Card["suit"], Card["rank"]][] = [["birch", 2]];
	it("passes the turn on and leaves the pile", function () {
		const match = removeSeat(play(table([TWO, TWO, TWO]), 0, 100, claim("birch", 2), 0), "s1", 10);
		expect(match.turn).toEqual({ seatId: "s2", lastActionAt: 10, openAt: PAUSE });
		expect(match.pile).toHaveLength(1);
		expect(match.seats[1]).toMatchObject({ removed: true, hand: [], won: 0, trophies: 0 });
		expect(() => applyAction(match, "s1", { type: "challenge", trait: "rank" }, 20)).toThrow("Et ole tässä pelissä.");
	});
	it("leaves the departed player's card beyond challenge, and the next player goes on from its claim", function () {
		const match = removeSeat(play(table([TWO, TWO, TWO]), 0, 101, claim("birch", 2), 0), "s0", 10);
		expect(canChallenge(match, "s2")).toBe(false);
		expect(play(match, 1, 200, claim("birch", 3), 10).pile).toHaveLength(2);
	});
	it("stands for an answer to a last card, and cancels the departed player's own", function () {
		const asked = play(table([ONE, TWO, TWO]), 0, 100, claim("birch", 2), 0);
		const answered = removeSeat(applyAction(asked, "s1", { type: "accept" }, 1), "s2", 2);
		expect(answered.seats[0]!.trophies).toBe(1);
		const cancelled = removeSeat(asked, "s0", 2);
		expect(cancelled.lastCard).toBeNull();
		expect(activeSeat(cancelled).id).toBe("s1");
	});
	it("ends the match without a winner when one player is left", function () {
		expect(removeSeat(table([TWO, TWO]), "s0", 10)).toMatchObject({ endReason: "too-few-players", winnerSeatIds: [] });
	});
	it("gives the departed player's trophies back", function () {
		const match = table([TWO, TWO, TWO]);
		match.seats[0]!.trophies = 1;
		expect(viewFor(match, "p1").trophiesLeft).toBe(2);
		expect(viewFor(removeSeat(match, "s0", 1), "p1").trophiesLeft).toBe(3);
	});
});

describe("hidden cards", function () {
	it("stay out of everyone's view: only the own hand and challenged cards are told", function () {
		const match = play(table([TWO, TWO, TWO]), 0, 101, claim("birch", 2), 0);
		const marked = structuredClone(match);
		// Every card gets an id that is easy to find in the text.
		marked.deck = marked.deck.map((each, index) => ({ ...each, id: 70000 + index }));
		marked.pile[0]!.card.id = 80000;
		for (const [index, seat] of marked.seats.entries()) { seat.hand = seat.hand.map((each, place) => ({ ...each, id: 91000 + index * 100 + place })); }
		for (const [person, own] of [["p0", 0], ["p1", 1], ["spectator", null]] as const) {
			const ids = JSON.stringify(viewFor(marked, person)).match(/\b[789]\d{4}\b/g) ?? [];
			expect(ids.toSorted()).toEqual(own === null ? [] : marked.seats[own]!.hand.map(each => String(each.id)));
		}
		expect(viewFor(marked, "p1").pile).toEqual([{ seatId: "s0", claim: claim("birch", 2) }]);
	});
	it("look the same to others whatever was really played", function () {
		const honest = play(table([TWO, TWO, TWO]), 0, 100, claim("birch", 2), 0);
		const liar = play(table([TWO, TWO, TWO]), 0, 101, claim("birch", 2), 0);
		for (const person of ["p1", "p2", "spectator"]) { expect(viewFor(liar, person)).toEqual(viewFor(honest, person)); }
	});
});

describe("computer players", function () {
	function playOut(mode: Mode, count: number, seed: number): void {
		const random = seeded(seed);
		let match = createMatch(`m${seed}`, people(count), random, 0, mode);
		const dealt = match.deck.length + count * 6;
		for (let step = 0; !isEnded(match); step++) {
			expect(step).toBeLessThan(2000);
			const now = step * 5000;
			const responses: [string, GameAction][] = [];
			for (const seat of match.seats) {
				const response = chooseResponse(viewFor(match, seat.personId), seat.id);
				if (response) { responses.push([seat.id, response]); }
			}
			const active = activeSeat(match);
			const [seatId, action] = responses[0] ?? [active.id, chooseTurn(viewFor(match, active.personId), active.id)];
			match = applyAction(match, seatId, action, now);
			const won = match.seats.reduce((sum, seat) => sum + seat.won, 0);
			expect(match.deck.length + match.pile.length + won + match.seats.reduce((sum, seat) => sum + seat.hand.length, 0)).toBe(dealt);
			if (!isEnded(match)) { expect(activeSeat(match).removed).toBe(false); expect(match.lastCard?.waiting.length).not.toBe(0); }
		}
		expect(match.winnerSeatIds.length).toBeGreaterThan(0);
	}
	it("make only legal moves and play every match to its end, with every card accounted for", function () {
		for (const mode of MODES) { for (let count = 2; count <= 6; count++) { for (let seed = 1; seed <= 8; seed++) { playOut(mode, count, seed * 31 + count); } } }
	});
	it("remember the cards that challenges have shown", function () {
		const said = claim("birch", 2);
		const fresh = play(table([TWO, [["tar", 7]], TWO]), 0, 100, said, 0);
		const shown = structuredClone(fresh);
		for (let copy = 0; copy < 3; copy++) { shown.log.unshift({ type: "challenge", seatId: "s2", targetId: "s0", trait: "rank", claim: said, card: card("birch", 2), winnerId: "s0", cards: 1, drew: 2, number: -copy }); }
		// With every birch 2 gone the claim cannot be true, so more of the whims lead to a challenge.
		function doubts(match: Match): number { return Array.from({ length: 60 }, (_, index) => chooseResponse({ ...viewFor(match, "p1"), id: `m${index}` }, "s1")).filter(response => response !== null).length; }
		expect(doubts(shown)).toBeGreaterThan(doubts(fresh));
	});
	it("choose the same whatever the hidden cards are", function () {
		for (let seed = 1; seed <= 30; seed++) {
			const match = createMatch("same", people(3), seeded(seed), 0);
			const first = activeSeat(match);
			const said = claim("tar", 2);
			const before = applyAction(match, first.id, { type: "play", card: first.hand[0]!.id, claim: said }, 0);
			const others = structuredClone(before);
			others.pile[0]!.card = { ...others.pile[0]!.card, suit: "tar", rank: 2 };
			others.deck.reverse();
			for (const seat of before.seats) {
				const view = viewFor(before, seat.personId);
				const swapped = structuredClone(others);
				for (const other of swapped.seats) { if (other.id !== seat.id) { other.hand = other.hand.map(each => ({ ...each, suit: "birch", rank: 1 })); } }
				const otherView = viewFor(swapped, seat.personId);
				expect(chooseResponse(otherView, seat.id)).toEqual(chooseResponse(view, seat.id));
				expect(chooseTurn(otherView, seat.id)).toEqual(chooseTurn(view, seat.id));
			}
		}
	});
});

describe("achievements", function () {
	/** The awards of a match that the stove has ended, with these tallies. */
	function awardsOf(...tallies: Partial<Tally>[]): ReturnType<typeof viewFor>["awards"] {
		const match = table(tallies.map(() => TWO));
		match.seats.forEach(function (seat, index) { seat.tally = { ...EMPTY_TALLY, rightDoubts: 1, ...tallies[index] }; });
		return viewFor({ ...match, endReason: "stove", winnerSeatIds: ["s0"] }, "spectator").awards;
	}
	it("go to a sole leader who did enough, with the figure", function () {
		expect(awardsOf({ lies: 6, caught: 1 }, { lies: 5, caught: 1 })).toEqual([{ key: "liar", seatIds: ["s0"], count: 6 }]);
		expect(awardsOf({ lies: 6, caught: 1 }, { lies: 6, caught: 1 })).toEqual([]);
		expect(awardsOf({ lies: 4, caught: 1 }, {})).toEqual([]);
	});
	it("are shared by everyone who met a condition", function () {
		expect(awardsOf({ stolenTrophies: 1 }, { stolenTrophies: 2 }, {})).toEqual([{ key: "thief", seatIds: ["s0", "s1"] }]);
	});
	it("count lies, also those that a challenge on the wrong trait missed", function () {
		// A tar 7 said to be tar 2 is a lie, but its suit is right.
		let match = play(table([TWO, TWO]), 0, 101, claim("tar", 2), 0);
		match = applyAction(match, "s1", { type: "challenge", trait: "suit" }, 1);
		expect(match.seats[0]!.tally).toMatchObject({ plays: 1, lies: 1, escapes: 1, caught: 0, biggestPile: 1 });
		expect(match.seats[1]!.tally).toMatchObject({ wrongDoubts: 1, rightDoubts: 0 });
	});
	it("tell a trophy taken with a lie from a lie caught on the last card", function () {
		const lied = play(table([[["tar", 7]], TWO]), 0, 100, claim("tar", 2), 0);
		expect(applyAction(lied, "s1", { type: "accept" }, 1).seats[0]!.tally).toMatchObject({ stolenTrophies: 1, fumbles: 0 });
		expect(applyAction(lied, "s1", { type: "challenge", trait: "suit" }, 1).seats[0]!.tally).toMatchObject({ stolenTrophies: 1, escapes: 1 });
		expect(applyAction(lied, "s1", { type: "challenge", trait: "rank" }, 1).seats[0]!.tally).toMatchObject({ stolenTrophies: 0, fumbles: 1, caught: 1 });
	});
	it("stay secret until the match ends, and a match cut short gives none", function () {
		const match = table([TWO, TWO]);
		match.seats[0]!.tally = { ...EMPTY_TALLY, lies: 9 };
		expect(viewFor(match, "p1").awards).toEqual([]);
		expect(JSON.stringify(viewFor(match, "p1"))).not.toContain("lies");
		expect(viewFor(endMatch(match, 5), "p1").awards).toEqual([]);
	});
	it("work for a match that was saved before there were any", function () {
		const match = table([TWO, TWO]);
		for (const seat of match.seats) { delete seat.tally; }
		expect(play(match, 0, 101, claim("tar", 2), 0).seats[0]!.tally).toMatchObject({ plays: 1, lies: 1 });
		const keys: AwardKey[] = viewFor({ ...match, endReason: "stove", winnerSeatIds: ["s0"] }, "p0").awards.map(award => award.key);
		expect(keys).toEqual([]);
	});
});
