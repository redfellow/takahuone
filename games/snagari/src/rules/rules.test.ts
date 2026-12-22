import { describe, expect, it } from "vitest";
import { CARDS, type Card, type Dish, type Gull, type Side } from "./cards";
import { chanceOfShortage, chooseAction, unseen } from "./computer";
import { activeSeat, applyAction, canRing, createMatch, endMatch, isEnded, momentOf, pointsOf, removeSeat, skipTurn, type GameAction, type Match } from "./index";
import { tally, type Order } from "./tally";
import { viewFor } from "./view";

function seeded(seed: number): () => number {
	let state = seed;
	return function () { state = Math.imul(state ^ (state >>> 15), 2246822519) + 1831565813 | 0; return ((state ^ (state >>> 13)) >>> 0) / 4294967296; };
}
function people(count: number): { id: string; name: string }[] { return Array.from({ length: count }, (_, index) => ({ id: `p${index}`, name: `P${index}` })); }
function food(one: Dish, many: Dish, count: number): Card { return CARDS.find(card => card.kind === "food" && card.sides[0].dish === one && card.sides[1].dish === many && card.sides[1].count === count)!; }
function gull(kind: Gull): Card { return CARDS.find(card => card.kind === "gull" && card.gull === kind)!; }
function order(card: Card, side: Side, seatId = "s0"): Order {
	if (card.kind !== "food") { throw new Error("Only food is ordered."); }
	return { card, side, seatId };
}
/** A match where the first seat starts, the kitchen holds `kitchen` and `draws` come next. */
function table(kitchen: readonly Card[], draws: readonly Card[], seats = kitchen.length): Match {
	const match = createMatch("m", people(seats), seeded(1), 0);
	match.turn.seatId = "s0";
	match.kitchen = kitchen.map((card, index) => ({ seatId: index < seats ? `s${index}` : null, card }));
	match.deck = [...CARDS.filter(card => !kitchen.includes(card) && !draws.includes(card)), ...[...draws].reverse()];
	return match;
}
function play(match: Match, ...actions: GameAction[]): Match { return actions.reduce((state, action) => applyAction(state, state.turn.seatId, action, seeded(5), 1), match); }
const DRAW: GameAction = { type: "draw" };
const BELL: GameAction = { type: "bell" };
function sell(side: Side): GameAction { return { type: "sell", side }; }

describe("the cards", function () {
	it("are 28 foods and three gulls, with the first dish the most common and the last the rarest", function () {
		const foods = CARDS.filter(card => card.kind === "food");
		expect(foods).toHaveLength(28);
		expect(CARDS.map(card => card.id)).toEqual(CARDS.map((_, index) => index));
		const portions = tally([], CARDS).stock;
		expect(portions).toEqual([33, 24, 24, 14]);
		for (const { sides } of foods) { expect(sides[0].dish).not.toBe(sides[1].dish); expect(sides[0].count).toBe(1); expect([2, 3]).toContain(sides[1].count); }
	});
});

describe("counting", function () {
	it("compares each dish on its own", function () {
		const counted = tally([order(food(0, 3, 2), 1)], [food(0, 1, 2), food(0, 2, 3)]);
		expect(counted).toMatchObject({ ordered: [0, 0, 0, 2], stock: [2, 2, 3, 0], short: [3] });
	});
	it("allows selling exactly what there is", function () { expect(tally([order(food(0, 1, 2), 1)], [food(0, 1, 2)]).short).toEqual([]); });
	it("lets the triple gull eat orders of three, also when only the drawn side is three", function () {
		const orders = [order(food(0, 1, 3), 1), order(food(0, 2, 3), 0)];
		expect(tally(orders, [gull("triple")])).toMatchObject({ eaten: [0], ordered: [1, 0, 0, 0], short: [0] });
	});
	it("lets the picky gull eat every order of its dish", function () { expect(tally([order(food(0, 2, 2), 1), order(food(2, 0, 2), 0)], [gull("picky")])).toMatchObject({ eaten: [0, 1], short: [] }); });
	it("lets the sleepy gull sleep", function () { expect(tally([order(food(0, 2, 2), 1)], [gull("sleepy")])).toMatchObject({ eaten: [], short: [2] }); });
});

describe("a round", function () {
	it("deals one card each, and one open card more for two players", function () {
		expect(createMatch("m", people(2), seeded(2), 0).kitchen.map(entry => entry.seatId)).toEqual(["s0", "s1", null]);
		const four = createMatch("m", people(4), seeded(2), 0);
		expect(four.kitchen).toHaveLength(4);
		expect(four.deck).toHaveLength(27);
	});
	it("gives the first scolding to the seller when too much was sold", function () {
		const match = play(table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [food(0, 3, 2)]), DRAW, sell(1), BELL);
		expect(match.results[0]).toMatchObject({ callerId: "s1", sellerId: "s0", scoldedId: "s0", points: 1, short: [3] });
		expect(match.turn).toMatchObject({ seatId: "s1", phase: "choose" });
		expect(match.round).toBe(2);
		expect(match.orders).toEqual([]);
	});
	it("gives it to the caller when there was enough, and the next one is worth more", function () {
		let match = play(table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [food(0, 1, 3)]), DRAW, sell(0), BELL);
		expect(match.results[0]).toMatchObject({ scoldedId: "s1", short: [] });
		expect(match.turn.seatId).toBe("s2");
		match = { ...match, kitchen: table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], []).kitchen, deck: [food(0, 1, 3)] };
		expect(play(match, DRAW, sell(0), BELL).results[1]!.points).toBe(2);
	});
	it("does not let anyone ring before an order, or act out of turn or phase", function () {
		const match = table([food(0, 1, 2), food(0, 2, 2)], [food(0, 1, 3)]);
		expect(canRing(match)).toBe(false);
		expect(() => play(match, BELL)).toThrow("Kelloa voi soittaa vasta");
		expect(() => applyAction(match, "s1", DRAW, seeded(1), 1)).toThrow("Ei ole sinun vuorosi.");
		expect(() => play(match, sell(0))).toThrow("Sinulla ei ole tilausta");
		expect(() => play(match, DRAW, DRAW)).toThrow("Päätä ensin");
		expect(() => play(match, DRAW, { type: "turn-order", order: 0 })).toThrow("Lokki ei ole");
	});
	it("makes the player ring when the deck is empty", function () {
		const match = play(table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [food(0, 1, 3)]), DRAW, sell(0));
		match.deck = [];
		expect(() => play(match, DRAW)).toThrow("Soita kelloa");
		expect(play(match, BELL).results).toHaveLength(1);
	});
});

describe("a drawn gull", function () {
	const kitchen = [food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)];
	it("turns one earlier order to its other side for good", function () {
		const match = play(table(kitchen, [food(0, 1, 3), gull("sleepy"), gull("picky")]), DRAW, sell(0), DRAW, { type: "turn-order", order: 0 });
		expect(match.orders[0]).toMatchObject({ side: 1, gull: "sleepy" });
		expect(match.sellerId).toBe("s1");
		expect(match.turn).toMatchObject({ seatId: "s2", phase: "choose" });
		// The only order is already turned, so the second gull has nothing to do.
		const after = play(match, DRAW);
		expect(after.orders[0]!.side).toBe(1);
		expect(after.turn).toMatchObject({ seatId: "s0", phase: "choose" });
		expect(after.sellerId).toBe("s2");
	});
	it("cannot turn an order twice", function () {
		const match = play(table(kitchen, [food(0, 1, 3), gull("sleepy"), food(0, 2, 3), gull("picky")]), DRAW, sell(0), DRAW, { type: "turn-order", order: 0 }, DRAW, sell(0), DRAW);
		expect(match.turn.phase).toBe("gull");
		expect(() => play(match, { type: "turn-order", order: 0 })).toThrow("ei voi enää kääntää");
	});
	it("only lands when there are no orders, and nobody can ring yet", function () {
		const match = play(table(kitchen, [gull("triple")]), DRAW);
		expect(match.turn).toMatchObject({ seatId: "s1", phase: "choose" });
		expect(canRing(match)).toBe(false);
	});
});

describe("guesses", function () {
	const start = table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [food(0, 3, 2)]);
	it("are counted at the bell and forgotten when the orders change", function () {
		let match = play(start, DRAW, sell(1));
		match = applyAction(match, "s2", { type: "guess", moment: momentOf(match), over: true }, seeded(1), 1);
		expect(viewFor(match, "p2").guess).toBe(true);
		expect(viewFor(match, "p0").guess).toBeNull();
		expect(JSON.stringify(viewFor(match, "p0"))).not.toContain('"guesses":{"s2"');
		const rung = play(match, BELL);
		expect(rung.results[0]!.guesses).toEqual({ s2: true });
		expect(rung.seats[2]!.record).toMatchObject({ guesses: 1, rightGuesses: 1 });
		expect(play(match, DRAW, rungSide(match)).guesses).toEqual({});
	});
	it("are refused from the player in turn and for orders that have changed", function () {
		const match = play(start, DRAW, sell(1));
		expect(() => applyAction(match, "s1", { type: "guess", moment: momentOf(match), over: true }, seeded(1), 1)).toThrow("Nyt on sinun vuorosi");
		expect(() => applyAction(match, "s2", { type: "guess", moment: "1.0.0", over: true }, seeded(1), 1)).toThrow("ehtivät muuttua");
	});
	function rungSide(match: Match): GameAction { return match.deck.at(-1)!.kind === "gull" ? { type: "turn-order", order: 0 } : sell(0); }
});

describe("the end", function () {
	function scolded(...scoldings: number[][]): Match {
		const match = table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [food(0, 3, 2)]);
		match.seats.forEach(function (seat, index) { seat.scoldings = scoldings[index]!; });
		match.results = Array.from({ length: scoldings.flat().length }, () => ({ round: 1, callerId: "s0", sellerId: "s1", scoldedId: "s0", points: 1, kitchen: [], orders: [], guesses: {}, ordered: [], stock: [], eaten: [], short: [] }));
		return match;
	}
	it("comes when someone has seven points, and the fewest points win", function () {
		const match = play(scolded([1, 2], [3], []), DRAW, sell(1), BELL);
		expect(pointsOf(match.seats[0]!)).toBe(7);
		expect(match).toMatchObject({ endReason: "finished", winnerSeatIds: ["s2"] });
		expect(viewFor(match, "p0").ranking).toEqual(["s2", "s1", "s0"]);
	});
	it("settles a tie by fewer scoldings, and then shares the win", function () {
		expect(play(scolded([4], [1, 2], [3]), DRAW, sell(1), BELL).winnerSeatIds).toEqual(["s2"]);
		expect(play(scolded([1, 2, 3], [], []), DRAW, sell(1), BELL).winnerSeatIds).toEqual(["s1", "s2"]);
	});
	it("can be brought about by the host", function () { expect(endMatch(createMatch("m", people(3), seeded(3), 0), 9)).toMatchObject({ endReason: "ended-by-host", endedAt: 9, winnerSeatIds: [] }); });
});

describe("skipping and leaving", function () {
	const start = table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [food(0, 3, 2), gull("sleepy")]);
	it("passes the turn and keeps the last seller answerable", function () {
		const match = skipTurn(play(start, DRAW, sell(1)), seeded(1), 2);
		expect(match).toMatchObject({ sellerId: "s0", turn: { seatId: "s2" } });
		expect(play(match, BELL).results[0]).toMatchObject({ scoldedId: "s0" });
	});
	it("deals with a card that was already drawn", function () {
		const sold = skipTurn(play(start, DRAW), seeded(1), 2);
		expect(sold.orders[0]).toMatchObject({ side: 0, seatId: "s0" });
		expect(skipTurn(play(sold, DRAW), seeded(1), 2).orders[0]).toMatchObject({ side: 1, gull: "sleepy" });
	});
	it("does not let a player ring on themselves after a skip", function () {
		const two = play(table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [food(0, 3, 2)], 2), DRAW, sell(0));
		const back = skipTurn(two, seeded(1), 2);
		expect(back.turn.seatId).toBe("s0");
		expect(canRing(back)).toBe(false);
		two.deck = [];
		const redealt = skipTurn(two, seeded(1), 2);
		expect(redealt).toMatchObject({ round: 1, orders: [], sellerId: null, results: [] });
		expect(redealt.deck.length).toBeGreaterThan(0);
	});
	it("deals the round again when someone leaves, with an open card once two are left", function () {
		const match = removeSeat(play(start, DRAW), "s0", seeded(1), 2);
		expect(match).toMatchObject({ round: 1, drawn: null, turn: { seatId: "s1", phase: "choose" } });
		expect(match.kitchen.map(entry => entry.seatId)).toEqual(["s1", "s2", null]);
		expect(removeSeat(match, "s2", seeded(1), 3).endReason).toBe("too-few-players");
	});
});

describe("what one may know", function () {
	it("leaves out the viewer's own card, and every held card for spectators", function () {
		const match = createMatch("m", people(2), seeded(4), 0);
		expect(viewFor(match, "p0").kitchen.map(entry => entry.card === null)).toEqual([true, false, false]);
		expect(viewFor(match, "someone").kitchen.map(entry => entry.card === null)).toEqual([true, true, false]);
		match.seats[1]!.removed = true;
		expect(viewFor(match, "p1").kitchen.map(entry => entry.card === null)).toEqual([true, true, false]);
	});
	it("is the same whatever the hidden cards are", function () {
		const match = play(createMatch("m", people(3), seeded(6), 0), DRAW);
		const other = structuredClone(match);
		const own = other.kitchen.findIndex(entry => entry.seatId === "s0");
		const swapped = other.kitchen[own]!.card;
		other.kitchen[own]!.card = other.deck[0]!;
		other.deck[0] = swapped;
		other.deck.reverse();
		expect(viewFor(other, "p0")).toEqual(viewFor(match, "p0"));
	});
});

describe("computer sellers", function () {
	it("count every unseen card as possibly their own", function () {
		const view = viewFor(play(table([food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)], [gull("sleepy")]), DRAW), "p1");
		expect(unseen(view)).toHaveLength(31 - 2 - 1);
	});
	it("ring when too much has surely been sold, and draw when it surely has not", function () {
		const none = [food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)];
		const match = play(table(none, [food(0, 3, 2), food(1, 3, 2)]), DRAW, sell(1), DRAW, sell(1));
		expect(chanceOfShortage(viewFor(match, "p2"))).toBe(1);
		expect(chooseAction(viewFor(match, "p2"), "hard")).toEqual(BELL);
		expect(chooseAction(viewFor(play(table(none, [food(0, 1, 3)]), DRAW, sell(0)), "p1"), "hard")).toEqual(DRAW);
	});
	it("never misjudge what is certain, however easy they are", function () {
		const none = [food(0, 1, 2), food(0, 2, 2), food(1, 0, 2)];
		const over = play(table(none, [food(0, 3, 2), food(1, 3, 2)]), DRAW, sell(1), DRAW, sell(1));
		const fine = play(table(none, [food(0, 1, 3)]), DRAW, sell(0));
		for (let game = 0; game < 50; game++) {
			expect(chooseAction({ ...viewFor(over, "p2"), id: `m${game}` }, "easy")).toEqual(BELL);
			expect(chooseAction({ ...viewFor(fine, "p1"), id: `m${game}` }, "easy")).toEqual(DRAW);
		}
	});
	it("lose more when easy than when hard", function () {
		const random = seeded(7);
		let easy = 0;
		for (let game = 0; game < 120; game++) {
			let match = createMatch(`duel${game}`, people(2), random, 0);
			while (!isEnded(match)) {
				const seat = activeSeat(match);
				match = applyAction(match, seat.id, chooseAction(viewFor(match, seat.personId), seat.id === "s0" ? "easy" : "hard"), random, 0);
			}
			if (match.winnerSeatIds.includes("s0")) { easy++; }
		}
		expect(easy).toBeLessThan(54);
	});
	for (const count of [2, 3, 4, 5, 6]) {
		it(`finish legal matches of ${count}, with every card in one place`, function () {
			for (let game = 0; game < 8; game++) {
				const random = seeded(count * 100 + game);
				let match = createMatch(`m${game}`, people(count), random, 0);
				while (!isEnded(match)) {
					const seat = activeSeat(match);
					match = applyAction(match, seat.id, chooseAction(viewFor(match, seat.personId), "hard"), random, 0);
					if (isEnded(match)) { break; }
					const ids = [...match.deck, ...match.kitchen.map(entry => entry.card), ...match.orders.map(entry => entry.card), ...(match.drawn ? [match.drawn] : [])].map(card => card.id);
					expect(new Set(ids).size).toBe(ids.length);
					expect(ids.length + match.gullsSeen.length - (match.drawn?.kind === "gull" ? 1 : 0)).toBe(CARDS.length);
				}
				expect(match.results.length).toBeLessThanOrEqual(7);
				expect(Math.max(...match.seats.map(pointsOf))).toBeGreaterThanOrEqual(7);
			}
		});
	}
});
