import { describe, expect, it } from "vitest";
import { achievements, DOORSTEP, EMPTY_TALLY, type AwardKey, type Tally } from "./achievements";
import { applyAction, createMatch, isEnded, type Gold, type Match } from "./index";
import { chooseAction } from "./computer";
import { publicView } from "./view";

interface Deeds { tally?: Partial<Tally>; gold?: Gold[][]; lost?: number[] }
/** An ended match in which each seat did what is given. */
function ended(deeds: readonly Deeds[], winners: readonly string[] = ["s0"]): Match {
	const match = createMatch("m", deeds.map((_, index) => ({ id: `p${index}`, name: `P${index}` })), () => 0, 0);
	match.seats.sort((one, other) => one.id.localeCompare(other.id));
	deeds.forEach(function (deed, index) {
		const seat = match.seats[index]!;
		seat.tally = { ...EMPTY_TALLY, ...deed.tally };
		seat.digger.banked = deed.gold ?? [[], [], []];
	});
	match.results = [0, 1, 2].map(number => ({ expedition: number + 1, seats: match.seats.map((seat, index) => ({ seatId: seat.id, gold: seat.digger.banked[number] ?? [], lost: deeds[index]!.lost?.[number] ?? 0 })) }));
	match.winnerSeatIds = [...winners]; match.endReason = "finished";
	return match;
}
function holders(match: Match, key: AwardKey): string[] { return achievements(match).find(award => award.key === key)?.seatIds ?? []; }
function piece(value: number): Gold { return { level: Math.floor(value / 4) + 1, value }; }

describe("achievements", function () {
	it("give a record only to a sole leader who passed the minimum", function () {
		expect(achievements(ended([{ tally: { burnt: 12 } }, { tally: { burnt: 11 } }]))).toContainEqual({ key: "pyromaniac", seatIds: ["s0"], count: 12 });
		expect(holders(ended([{ tally: { burnt: 12 } }, { tally: { burnt: 12 } }]), "pyromaniac")).toEqual([]);
		expect(holders(ended([{ tally: { burnt: 11 } }, {}]), "pyromaniac")).toEqual([]);
		expect(achievements(ended([{}, { lost: [2, 3, 0] }]))).toContainEqual({ key: "donor", seatIds: ["s1"], count: 5 });
	});
	it("are shared by everyone who did the same deed", function () {
		expect(holders(ended([{ tally: { farEnd: true } }, { tally: { farEnd: true } }, {}]), "farEnd")).toEqual(["s0", "s1"]);
	});
	it("tell those who lost gold every time from those who always brought some home", function () {
		const match = ended([{ lost: [1, 1, 1] }, { gold: [[piece(1)], [piece(2)], [piece(5)]] }, { lost: [1, 0, 1] }]);
		expect(holders(match, "regular")).toEqual(["s0"]);
		expect(holders(match, "coward")).toEqual(["s1"]);
	});
	it("look at the values that came home", function () {
		const match = ended([{ gold: [[piece(0), piece(0)], [], []] }, { gold: [[], [], [piece(15)]] }], ["s1"]);
		expect(holders(match, "gravel")).toEqual(["s0"]);
		expect(holders(match, "jackpot")).toEqual(["s1"]);
		expect(holders(match, "lateBloomer")).toEqual(["s1"]);
		expect(holders(ended([{}, {}]), "lateBloomer")).toEqual([]);
	});
	it("are not given before the match has been played to its end", function () {
		const match = ended([{ tally: { farEnd: true } }, {}]);
		expect(achievements({ ...match, endReason: null })).toEqual([]);
		expect(achievements({ ...match, endReason: "ended-by-host" })).toEqual([]);
	});
	it("count the burnt torches, the loads and the close calls of real matches", function () {
		let seed = 11;
		function random(): number { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
		for (let round = 0; round < 10; round++) {
			let match = createMatch(`r${round}`, [0, 1, 2].map(index => ({ id: `p${index}`, name: `P${index}` })), random, 0);
			const burnt = new Map<string, number>();
			const door = new Set<string>();
			let seen = 0;
			while (!isEnded(match)) {
				const before = match;
				match = applyAction(match, match.turn.seatId, chooseAction(publicView(match), match.turn.seatId), random, 0);
				for (const event of match.log.filter(candidate => candidate.number > seen)) {
					if (event.type === "turn") { burnt.set(event.seatId, (burnt.get(event.seatId) ?? 0) + event.burnt); }
					if (event.type === "wolves") {
						for (const seat of before.seats.filter(candidate => event.seatIds.includes(candidate.id) && candidate.id !== before.turn.seatId)) {
							if (seat.digger.place! < DOORSTEP && seat.digger.load.length > 0) { door.add(seat.id); }
						}
					}
				}
				seen = match.log.at(-1)!.number;
			}
			for (const seat of match.seats) {
				expect(seat.tally?.burnt).toBe(burnt.get(seat.id));
				if (door.has(seat.id)) { expect(holders(match, "atTheDoor")).toContain(seat.id); }
			}
		}
	});
});
