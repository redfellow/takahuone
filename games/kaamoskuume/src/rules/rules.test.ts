import { describe, expect, it } from "vitest";
import { applyAction, createMatch, endMatch, isEnded, removeSeat, RULES, rulesFor, skipTurn, standings, walk, type GameAction, type Gold, type Match, type Piece } from "./index";
import { chooseAction } from "./computer";
import { forecast, landings, stepRange } from "./forecast";
import { publicView } from "./view";

const NAMES = ["Aino", "Eero", "Satu", "Ville", "Olli", "Meri"];
function seeded(seed: number): () => number {
	let state = seed;
	return function () {
		state = (state + 0x6d2b79f5) | 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}
function people(count: number): { id: string; name: string }[] { return NAMES.slice(0, count).map(name => ({ id: `p-${name}`, name })); }
/** A match whose players take their first turns in the order s0, s1 and so on. */
function match(count = 2, seed = 1): Match {
	const state = createMatch("m", people(count), seeded(seed), 1000);
	state.seats.sort((one, other) => one.id.localeCompare(other.id));
	state.starters = ["s0"]; state.turn.seatId = "s0";
	return state;
}
/** A random source that rolls the given die faces. */
function dice(...faces: number[]): () => number {
	const queue = [...faces];
	return function () { return ((queue.shift() ?? 1) - 1) / 3 + 0.01; };
}
function act(state: Match, action: GameAction, ...faces: number[]): Match { return applyAction(state, state.turn.seatId, action, dice(...faces), 2000); }
function gold(level: number, value = level * 4 - 4): Piece { return [{ level, value }]; }
function put(state: Match, seat: number, place: number | null, load: Piece[] = [], turned = false): void { Object.assign(state.seats[seat]!.digger, { place, load, turned }); }
function allGold(state: Match): Gold[] {
	return [
		...state.trail.flatMap(space => space ?? []), ...state.abandoned.flat(), ...(state.ending?.buried.flat() ?? []),
		...state.seats.flatMap(seat => [...seat.digger.load.flat(), ...seat.digger.banked.flat()])
	];
}
function digger(state: Match, seat: number): Match["seats"][number]["digger"] { return state.seats[seat]!.digger; }

describe("setup", function () {
	it("lays 32 hidden gold pieces in level order for two, every value twice", function () {
		const state = match(2);
		expect(state.trail.map(space => space![0]!.level)).toEqual([1, 2, 3, 4].flatMap(level => Array<number>(8).fill(level)));
		const values = allGold(state).map(piece => piece.value).sort((a, b) => a - b);
		expect(values).toEqual(Array.from({ length: 32 }, (_, index) => index >> 1));
	});
	it("brings 8 more gold pieces and 5 more torches for each player after the second", function () {
		for (let count = 2; count <= 6; count++) {
			const state = match(count);
			expect(state.torches).toBe(15 + 5 * count);
			for (const level of [1, 2, 3, 4]) {
				const values = allGold(state).filter(piece => piece.level === level).map(piece => piece.value);
				expect(values).toHaveLength(4 + 2 * count);
				expect(values.reduce((sum, value) => sum + value, 0) / values.length).toBe(level * 4 - 2.5);
			}
			expect(state.trail.map(space => space![0]!.level)).toEqual([1, 2, 3, 4].flatMap(level => Array<number>(4 + 2 * count).fill(level)));
		}
	});
	it("shuffles each level and chooses the first player at random", function () {
		expect(match(2, 1).trail).not.toEqual(match(2, 2).trail);
		const starters = new Set(Array.from({ length: 40 }, (_, seed) => createMatch("m", people(4), seeded(seed), 0).turn.seatId));
		expect(starters.size).toBe(4);
	});
	it("starts with full torches and everyone in the cabin", function () {
		const state = match(3);
		expect(state).toMatchObject({ expedition: 1, torches: 30 });
		expect(state.seats.every(seat => seat.digger.place === null && !seat.digger.turned && seat.digger.load.length === 0)).toBe(true);
	});
	it("needs 2–6 different players", function () {
		expect(() => createMatch("m", people(1), seeded(1), 0)).toThrow("2–6");
		expect(() => createMatch("m", [...people(6), { id: "x", name: "X" }], seeded(1), 0)).toThrow("2–6");
		expect(() => createMatch("m", [people(1)[0]!, people(1)[0]!], seeded(1), 0)).toThrow("toistua");
	});
});

describe("torches", function () {
	it("burn at the start of a turn by the pieces carried, less the one in the pocket", function () {
		const state = match();
		state.torches = 10;
		put(state, 1, 5, [gold(1), gold(2), gold(1)]);
		const next = act(act(state, { type: "roll", turnBack: false }, 1, 1), { type: "leave" });
		expect(next.turn).toMatchObject({ seatId: "s1", phase: "roll" });
		expect(next.torches).toBe(8);
		expect(next.log.at(-1)).toMatchObject({ type: "turn", burnt: 2, torches: 8 });
	});
	it("do not burn for a single piece", function () {
		const state = match();
		put(state, 1, 5, [gold(4)]);
		expect(act(act(state, { type: "roll", turnBack: false }, 1, 1), { type: "leave" }).torches).toBe(25);
	});
	it("do not fall below 0, and the turn that empties them is the last", function () {
		const state = match();
		state.torches = 1;
		put(state, 1, 5, [gold(1), gold(1), gold(1)]);
		const last = act(act(state, { type: "roll", turnBack: false }, 1, 1), { type: "leave" });
		expect(last.torches).toBe(0);
		expect(publicView(last).lastTurn).toBe(true);
		const ended = act(act(last, { type: "roll", turnBack: false }, 1, 3), { type: "leave" });
		expect(ended.expedition).toBe(2);
		expect(ended.torches).toBe(25);
	});
	it("do not burn for gold already in the cabin", function () {
		const state = match();
		digger(state, 1).banked[0] = [{ level: 1, value: 2 }];
		expect(act(act(state, { type: "roll", turnBack: false }, 1, 1), { type: "leave" }).torches).toBe(25);
	});
});

describe("moving", function () {
	it("turns back only on the trail and only once", function () {
		const state = match();
		expect(() => act(state, { type: "roll", turnBack: true }, 1, 1)).toThrow("kämpällä");
		put(state, 0, 10);
		const turned = act(state, { type: "roll", turnBack: true }, 1, 2);
		expect(digger(turned, 0)).toMatchObject({ place: 7, turned: true });
		turned.turn = { seatId: "s0", phase: "roll", lastActionAt: 0 };
		expect(() => act(turned, { type: "roll", turnBack: true }, 1, 1)).toThrow("jo kääntynyt");
		expect(digger(act(turned, { type: "roll", turnBack: false }, 1, 1), 0).place).toBe(5);
	});
	it("subtracts the load from the roll, but not the piece in the pocket", function () {
		const state = match();
		put(state, 0, 4, [gold(1), gold(1), gold(1)]);
		const next = act(state, { type: "roll", turnBack: false }, 1, 3);
		expect(digger(next, 0).place).toBe(6);
		expect(next.log.findLast(event => event.type === "roll")).toMatchObject({ load: 2, gear: 0 });
		put(state, 0, 4, [gold(4)]);
		expect(digger(act(state, { type: "roll", turnBack: false }, 1, 3), 0).place).toBe(8);
	});
	it("goes one step further with a beanie and two with snowshoes as well", function () {
		const state = match();
		put(state, 0, 4, [gold(1), gold(1)]);
		for (const [expedition, place] of [[1, 5], [2, 6], [3, 7]] as const) {
			state.expedition = expedition;
			expect(digger(act(state, { type: "roll", turnBack: false }, 1, 1), 0).place).toBe(place);
		}
	});
	it("keeps the old costs in a match saved before the pocket and the gear", function () {
		const { torches, expeditions, dieFaces, dice: count, levels, stashSize } = RULES;
		const state = createMatch("old", people(2), () => 0, 0, { torches, expeditions, dieFaces, dice: count, levels, stashSize });
		state.expedition = 3;
		put(state, 0, 4, [gold(1), gold(1), gold(1)]); put(state, 1, 9, [gold(1)]);
		const next = act(state, { type: "roll", turnBack: false }, 1, 3);
		expect(digger(next, 0).place).toBe(5);
		expect(act(next, { type: "leave" }).torches).toBe(24);
		expect(stepRange(publicView(state), 3)).toEqual([0, 3]);
	});
	it("lets a player too heavy to move still dig", function () {
		const state = match();
		put(state, 0, 4, [gold(1), gold(1), gold(1), gold(1)]);
		const stuck = act(state, { type: "roll", turnBack: false }, 1, 2);
		expect(digger(stuck, 0).place).toBe(4);
		expect(digger(act(stuck, { type: "take" }), 0).load).toHaveLength(5);
	});
	it("jumps over others without counting them", function () {
		const state = match(3);
		put(state, 0, 4); put(state, 1, 5);
		expect(digger(act(state, { type: "roll", turnBack: false }, 1, 1), 0).place).toBe(7);
		put(state, 2, 6);
		expect(digger(act(state, { type: "roll", turnBack: false }, 1, 1), 0).place).toBe(8);
	});
	it("stops on the last free space", function () {
		const state = match();
		put(state, 0, 29);
		expect(digger(act(state, { type: "roll", turnBack: false }, 3, 3), 0).place).toBe(31);
		put(state, 1, 31);
		expect(digger(act(state, { type: "roll", turnBack: false }, 3, 3), 0).place).toBe(30);
		put(state, 0, 30);
		expect(digger(act(state, { type: "roll", turnBack: false }, 3, 3), 0).place).toBe(30);
	});
	it("reaches the cabin when the roll passes the first space", function () {
		expect(walk(2, 3, true, new Set(), 32)).toEqual([1, 0, null]);
		expect(walk(2, 2, true, new Set([1]), 32)).toEqual([0, null]);
	});
	it("counts a player who cannot leave the cabin as returned", function () {
		const state = match();
		state.trail = [gold(4)];
		put(state, 1, 0);
		const next = act(state, { type: "roll", turnBack: false }, 1, 1);
		expect(digger(next, 0)).toMatchObject({ place: null, back: true });
		expect(next.turn.seatId).toBe("s1");
	});
});

describe("digging", function () {
	it("takes gold and leaves a pit", function () {
		const next = act(act(match(), { type: "roll", turnBack: false }, 1, 2), { type: "take" });
		expect(next.trail[2]).toBeNull();
		expect(digger(next, 0).load).toHaveLength(1);
		expect(next.turn.seatId).toBe("s1");
	});
	it("drops a chosen piece into a pit", function () {
		const state = match();
		put(state, 0, 4, [gold(1), gold(3), gold(2)]);
		state.trail[5] = null;
		const there = act(state, { type: "roll", turnBack: false }, 1, 2);
		expect(() => act(there, { type: "take" })).toThrow("ei ole kultaa");
		expect(() => act(there, { type: "drop", piece: 3 })).toThrow("tätä kultaa");
		const next = act(there, { type: "drop", piece: 1 });
		expect(next.trail[5]).toEqual(gold(3));
		expect(digger(next, 0).load).toEqual([gold(1), gold(2)]);
	});
	it("refuses to drop on gold", function () {
		const state = match();
		put(state, 0, 4, [gold(1)]);
		expect(() => act(act(state, { type: "roll", turnBack: false }, 1, 2), { type: "drop", piece: 0 })).toThrow("tyhjään kuoppaan");
	});
	it("passes on by itself from a pit with empty pockets", function () {
		const state = match();
		state.trail[1] = null;
		expect(act(state, { type: "roll", turnBack: false }, 1, 1).turn).toMatchObject({ seatId: "s1", phase: "roll" });
	});
	it("accepts actions only in their phase and from the active player", function () {
		const state = match();
		expect(() => act(state, { type: "take" })).toThrow("Heitä ensin");
		expect(() => act(act(state, { type: "roll", turnBack: false }, 1, 1), { type: "roll", turnBack: false })).toThrow("Päätä ensin");
		expect(() => act(state, { type: "bury", order: [] })).toThrow("ei haudata");
		expect(() => applyAction(state, "s1", { type: "roll", turnBack: false }, dice(1, 1), 0)).toThrow("vuorosi");
	});
});

describe("the end of an expedition", function () {
	it("keeps gold brought home and passes over players in the cabin", function () {
		const state = match(3);
		put(state, 0, 1, [gold(2), gold(3)], true); put(state, 1, 8); put(state, 2, 9);
		const next = act(state, { type: "roll", turnBack: false }, 3, 3);
		expect(digger(next, 0)).toMatchObject({ back: true, load: [], place: null });
		expect(digger(next, 0).banked[0]).toHaveLength(2);
		const round = act(act(next, { type: "roll", turnBack: false }, 1, 3), { type: "leave" });
		expect(act(act(round, { type: "roll", turnBack: false }, 1, 1), { type: "leave" }).turn.seatId).toBe("s1");
	});
	it("comes when everyone is back, and another player starts", function () {
		const state = match(3);
		put(state, 0, 0, [], true); digger(state, 1).back = true; digger(state, 2).back = true;
		const next = act(state, { type: "roll", turnBack: false }, 1, 1);
		expect(next.expedition).toBe(2);
		expect(next.turn.seatId).not.toBe("s0");
		expect(next.log.some(event => event.type === "wolves")).toBe(false);
	});
	it("draws a new order, and everyone starts an expedition before anyone starts another", function () {
		const orders = new Set<string>();
		for (let seed = 0; seed < 60; seed++) {
			for (const count of [2, 3, 5]) {
				const random = seeded(seed);
				let state = createMatch("m", people(count), random, 0);
				const starters = [state.turn.seatId];
				for (let expedition = 2; expedition <= 3; expedition++) {
					state.torches = 0;
					state = skipTurn(state, random, 0);
					expect(state).toMatchObject({ expedition, turn: { seatId: state.seats[0]!.id } });
					starters.push(state.turn.seatId);
					if (count === 3) { orders.add(state.seats.map(seat => seat.id).join()); }
				}
				expect(new Set(starters).size).toBe(Math.min(count, 3));
				expect(starters[1]).not.toBe(starters[0]);
				expect(starters[2]).not.toBe(starters[1]);
			}
		}
		expect(orders.size).toBe(6);
	});
	it("keeps removed players out of the new order", function () {
		const state = match(3);
		const gone = removeSeat(state, "s1", seeded(1), 0);
		gone.torches = 0;
		const next = skipTurn(gone, seeded(1), 0);
		expect(next.seats.map(seat => seat.id)).toEqual(["s2", "s0", "s1"]);
		expect(next.turn.seatId).toBe("s2");
	});
	it("records a player caught with empty hands", function () {
		const state = match(2);
		state.torches = 0;
		put(state, 0, 1, [], true); put(state, 1, 12, []);
		expect(act(state, { type: "roll", turnBack: false }, 3, 3).results[0]!.seats).toEqual([{ seatId: "s0", gold: [], lost: 0 }, { seatId: "s1", gold: [], lost: 0, caught: true }]);
	});
	it("saves a player who gets home on the last turn and catches the others", function () {
		const state = match(3);
		digger(state, 2).banked[0] = [{ level: 1, value: 3 }];
		state.torches = 0;
		put(state, 0, 1, [gold(4, 15)], true); put(state, 1, 12, [gold(2)]); put(state, 2, 20, [gold(2)]);
		const next = act(state, { type: "roll", turnBack: false }, 3, 3);
		expect(next.expedition).toBe(2);
		expect(next.results[0]!.seats).toEqual([
			{ seatId: "s0", gold: [{ level: 4, value: 15 }], lost: 0 },
			{ seatId: "s1", gold: [], lost: 1, caught: true },
			{ seatId: "s2", gold: [{ level: 1, value: 3 }], lost: 1, caught: true }
		]);
		expect(next.trail.at(-1)).toEqual([...gold(2), ...gold(2)]);
	});
	it("buries in stashes of three, the nearest player first", function () {
		const state = match(3);
		state.torches = 0;
		put(state, 0, 1, [], true); put(state, 1, 20, [gold(2, 4), gold(2, 5)]); put(state, 2, 10, [gold(1, 1), gold(1, 2)]);
		const next = act(state, { type: "roll", turnBack: false }, 3, 3);
		expect(next.trail.slice(-2)).toEqual([[...gold(1, 1), ...gold(1, 2), ...gold(2, 4)], gold(2, 5)]);
	});
	it("asks for the order only when it can be seen, and keeps a stash together", function () {
		const state = match();
		state.torches = 0;
		const stash: Piece = [...gold(3), ...gold(3), ...gold(4)];
		put(state, 0, 1, [], true); put(state, 1, 10, [stash, gold(1)]);
		const asked = act(state, { type: "roll", turnBack: false }, 3, 3);
		expect(asked.turn).toMatchObject({ seatId: "s1", phase: "bury" });
		expect(() => act(asked, { type: "bury", order: [0] })).toThrow("jokaiselle");
		expect(() => act(asked, { type: "bury", order: [0, 0] })).toThrow("jokaiselle");
		expect(act(asked, { type: "bury", order: [1, 0] }).trail.slice(-2)).toEqual([gold(1), stash]);
		expect(skipTurn(asked, seeded(1), 0).trail.slice(-2)).toEqual([stash, gold(1)]);
	});
	it("closes the pits and keeps the order", function () {
		const state = match();
		state.trail[3] = null; state.trail[9] = null;
		const left = state.trail.filter(space => space !== null);
		put(state, 0, 0, [], true); digger(state, 1).back = true;
		expect(act(state, { type: "roll", turnBack: false }, 1, 1).trail).toEqual(left);
	});
	it("does not ask anyone to bury after the last expedition", function () {
		const state = match();
		state.expedition = 3; state.torches = 0;
		put(state, 0, 1, [gold(4, 15)], true); put(state, 1, 10, [gold(1), gold(3)]);
		expect(act(state, { type: "roll", turnBack: false }, 3, 3)).toMatchObject({ endReason: "finished", winnerSeatIds: ["s0"] });
	});
	it("ends the match when no gold is left", function () {
		const state = match();
		state.trail = [null, null];
		put(state, 0, 0, [gold(4, 15)], true); digger(state, 1).back = true;
		expect(act(state, { type: "roll", turnBack: false }, 3, 3)).toMatchObject({ endReason: "finished", expedition: 1 });
	});
	it("makes a stash cost as much as a single piece", function () {
		const state = match();
		put(state, 1, 4, [gold(2), [...gold(1), ...gold(1), ...gold(1)]]);
		const next = act(act(state, { type: "roll", turnBack: false }, 1, 1), { type: "leave" });
		expect(next.torches).toBe(24);
		expect(digger(act(next, { type: "roll", turnBack: false }, 1, 2), 1).place).toBe(6);
	});
});

describe("winning", function () {
	function finished(first: Piece, second: Piece): Match {
		const state = match();
		state.expedition = 3;
		put(state, 0, 0, [], true); digger(state, 1).back = true;
		digger(state, 0).banked = [first]; digger(state, 1).banked = [second];
		return act(state, { type: "roll", turnBack: false }, 3, 3);
	}
	it("goes to the most points", function () {
		const state = finished(gold(1, 3), gold(4, 12));
		expect(state.winnerSeatIds).toEqual(["s1"]);
		expect(standings(state).map(entry => entry.score)).toEqual([12, 3]);
	});
	it("breaks a tie by the most gold of the highest level", function () {
		expect(finished([...gold(4, 12), ...gold(1, 0)], [...gold(2, 5), ...gold(2, 7)]).winnerSeatIds).toEqual(["s0"]);
		expect(finished([...gold(3, 8), ...gold(1, 3)], [...gold(3, 11)]).winnerSeatIds).toEqual(["s0"]);
	});
	it("is shared when nothing breaks the tie", function () {
		expect(finished([...gold(2, 4), ...gold(2, 6)], [...gold(2, 5), ...gold(2, 5)]).winnerSeatIds).toEqual(["s0", "s1"]);
	});
});

describe("absent players", function () {
	it("stay in place with their load when skipped", function () {
		const state = match();
		put(state, 0, 5, [gold(1), gold(2)]); put(state, 1, 8);
		const next = skipTurn(state, seeded(1), 0);
		expect(digger(next, 0)).toMatchObject({ place: 5, load: [gold(1), gold(2)] });
		expect(next.turn.seatId).toBe("s1");
	});
	it("leave their load for the far end when removed", function () {
		const state = match(4);
		put(state, 0, 5, [gold(2), gold(1)]);
		const gone = removeSeat(state, "s0", seeded(1), 0);
		expect(gone.turn.seatId).toBe("s1");
		expect(gone.abandoned).toHaveLength(2);
		for (const seat of [2, 3]) { digger(gone, seat).back = true; }
		put(gone, 1, 0, [], true);
		const next = act(gone, { type: "roll", turnBack: false }, 1, 1);
		expect(next.trail.at(-1)).toEqual([...gold(2), ...gold(1)]);
		expect(next.results[0]!.seats.map(seat => seat.seatId)).toEqual(["s1", "s2", "s3"]);
	});
	it("can be removed while choosing a burial order", function () {
		const state = match(3);
		state.torches = 0;
		put(state, 0, 1, [], true); put(state, 1, 10, [gold(3), gold(1)]); digger(state, 2).back = true;
		const next = removeSeat(act(state, { type: "roll", turnBack: false }, 3, 3), "s1", seeded(1), 0);
		expect(next).toMatchObject({ expedition: 2, turn: { seatId: "s2" } });
		expect(next.trail.at(-1)).toHaveLength(2);
	});
	it("end the match without a winner when too few are left", function () {
		expect(removeSeat(match(), "s0", seeded(1), 0)).toMatchObject({ endReason: "too-few-players", winnerSeatIds: [] });
	});
	it("do not keep the host from ending the match", function () {
		const ended = endMatch(match(), 5);
		expect(ended).toMatchObject({ endReason: "ended-by-host", winnerSeatIds: [], endedAt: 5 });
		expect(() => act(ended, { type: "roll", turnBack: false })).toThrow("päättynyt");
	});
});

describe("advice", function () {
	it("shows the steps a load leaves and where a roll can end", function () {
		const state = match(3);
		put(state, 0, 3, [gold(1), gold(1), gold(1)]); put(state, 1, 5); put(state, 2, 1);
		const view = publicView(state);
		const seat = view.seats[0]!;
		expect(stepRange(view, 0)).toEqual([2, 6]);
		expect(stepRange(view, 1)).toEqual([2, 6]);
		expect(stepRange(view, 3)).toEqual([0, 4]);
		expect(stepRange(view, 7)).toEqual([0, 0]);
		expect(landings(view, seat, false)).toEqual([3, 4, 6, 7, 8]);
		expect(landings(view, seat, true)).toEqual([3, 2, 0, null]);
		state.expedition = 3;
		expect(stepRange(publicView(state), 3)).toEqual([2, 6]);
	});
	it("warns when the torches are likely to run out on the way home", function () {
		const state = match();
		put(state, 0, 15, [gold(1), gold(1), gold(1)]); put(state, 1, 4, [gold(1), gold(1)]);
		state.torches = 24;
		expect(forecast(publicView(state), publicView(state).seats[0]!)).toEqual({ distance: 16, turns: 8, rounds: 9, late: false });
		state.torches = 6;
		expect(forecast(publicView(state), publicView(state).seats[0]!)).toMatchObject({ turns: 8, rounds: 3, late: true });
		put(state, 0, null);
		expect(forecast(publicView(state), publicView(state).seats[0]!)).toBeNull();
	});
});

/** Every action the rules allow now. */
function legalActions(state: Match): GameAction[] {
	const { load, place, turned } = digger(state, state.seats.findIndex(seat => seat.id === state.turn.seatId));
	if (state.turn.phase === "bury") { return [{ type: "bury", order: load.map((_, index) => index).reverse() }]; }
	if (state.turn.phase === "roll") { return [{ type: "roll", turnBack: false }, ...(place !== null && !turned ? [{ type: "roll", turnBack: true } as const] : [])]; }
	return [{ type: "leave" }, ...(state.trail[place!] ? [{ type: "take" } as const] : load.map((_, piece) => ({ type: "drop", piece } as const)))];
}
/** Every number under a `value` key, and every gold object, anywhere in what is sent. */
function valuesIn(data: unknown): number[] {
	if (Array.isArray(data)) { return data.flatMap(valuesIn); }
	if (data === null || typeof data !== "object") { return []; }
	return Object.entries(data).flatMap(([key, value]) => key === "value" && typeof value === "number" ? [value] : valuesIn(value));
}

describe("whole matches", function () {
	it("conserve gold and reveal only what ended expeditions brought home, whatever is played", function () {
		for (let seed = 0; seed < 30; seed++) {
			const random = seeded(seed);
			let state = createMatch(`r${seed}`, people(2 + seed % 5), random, 0);
			let actions = 0;
			while (!isEnded(state) && actions < 5000) {
				const actionsNow = legalActions(state);
				state = applyAction(state, state.turn.seatId, actionsNow[Math.floor(random() * actionsNow.length)]!, random, ++actions);
				if (!isEnded(state)) { expect(allGold(state)).toHaveLength(rulesFor(state.seats.length).levels.flat().length); }
				const view = publicView(state);
				const revealed = state.results.flatMap(result => result.seats.flatMap(seat => seat.gold.map(piece => piece.value)));
				expect(valuesIn({ ...view, results: [] }).sort()).toEqual(revealed.sort());
				expect(valuesIn([view.trail, view.buried, view.log, view.seats.map(seat => [seat.load, seat.safe])])).toEqual([]);
			}
			expect(state).toMatchObject({ endReason: "finished" });
			expect(state.results).toHaveLength(3);
		}
	});
	it("are finished by computers with 2–6 seats", function () {
		for (let seed = 0; seed < 30; seed++) {
			const random = seeded(seed);
			let state = createMatch(`c${seed}`, people(2 + seed % 5), random, 0);
			let actions = 0;
			while (!isEnded(state)) {
				expect(++actions).toBeLessThan(1000);
				state = applyAction(state, state.turn.seatId, chooseAction(publicView(state), state.turn.seatId), random, actions);
			}
			expect(state.endReason).toBe("finished");
		}
	});
	it("look the same to a computer when only hidden values differ", function () {
		const random = seeded(7);
		let state = createMatch("h", people(4), random, 0);
		while (!isEnded(state)) {
			const other = structuredClone(state);
			for (const space of other.trail) { for (const piece of space ?? []) { piece.value = 99; } }
			for (const seat of other.seats) { for (const piece of seat.digger.load.flat()) { piece.value = 99; } }
			const choice = chooseAction(publicView(state), state.turn.seatId);
			expect(chooseAction(publicView(other), other.turn.seatId)).toEqual(choice);
			state = applyAction(state, state.turn.seatId, choice, random, 0);
		}
	});
	it("keep the numbers they started with", function () {
		expect(match().rules).toEqual(RULES);
		const short = createMatch("m", people(2), seeded(1), 0, { ...RULES, torches: 5, expeditions: 1 });
		expect(short.torches).toBe(5);
		put(short, 0, 0, [], true); digger(short, 1).back = true; short.turn.seatId = "s0";
		expect(act(short, { type: "roll", turnBack: false }, 1, 1).endReason).toBe("finished");
	});
});
