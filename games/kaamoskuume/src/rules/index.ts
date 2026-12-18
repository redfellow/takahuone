import { requireCondition, type Person, type Random } from "@takahuone/kit";
import { DOORSTEP, EMPTY_TALLY, type Tally } from "./achievements";

export const MIN_SEATS = 2;
export const MAX_SEATS = 6;
/** How many events the match log keeps; older ones are dropped. */
export const LOG_LIMIT = 200;

/** The numbers of the game. A match carries its own copy, so a saved match finishes under the rules it started with. */
export interface Rules {
	readonly torches: number; readonly expeditions: number; readonly dieFaces: readonly number[]; readonly dice: number;
	/** The gold values of each level, nearest the cabin first. */
	readonly levels: readonly (readonly number[])[];
	readonly stashSize: number;
	/** How many pieces fit in the pocket, where they neither slow anyone down nor burn torches. Missing from matches saved before there were pockets. */
	readonly pocket?: number;
	/** The steps that the gear adds to each roll, by expedition. Missing from matches saved before there was gear. */
	readonly gear?: readonly number[];
}
/** The rules for two players. */
export const RULES: Rules = {
	torches: 25, expeditions: 3, dieFaces: [1, 1, 2, 2, 3, 3], dice: 2,
	levels: [[0, 0, 1, 1, 2, 2, 3, 3], [4, 4, 5, 5, 6, 6, 7, 7], [8, 8, 9, 9, 10, 10, 11, 11], [12, 12, 13, 13, 14, 14, 15, 15]],
	stashSize: 3, pocket: 1, gear: [0, 1, 2]
};
/** What each player after the second brings along, so that a bigger group has enough light and gold. */
const TORCHES_PER_EXTRA = 5;
const GOLD_PER_EXTRA = 2;
/** The rules for a group: each player after the second adds torches, and two pieces to every level, in turn its extreme and its middle values. */
export function rulesFor(players: number): Rules {
	const extra = Math.max(0, players - MIN_SEATS);
	return {
		...RULES, torches: RULES.torches + extra * TORCHES_PER_EXTRA,
		levels: RULES.levels.map(function (values) {
			const each = [...new Set(values)];
			const added = Array.from({ length: extra * GOLD_PER_EXTRA }, (_, index) => [each[0]!, each[3]!, each[1]!, each[2]!][index % 4]!);
			return [...values, ...added].sort((a, b) => a - b);
		})
	};
}
/** What a load costs, in torches each turn and in steps each roll: the pieces that do not fit in the pocket. */
export function weightOf(pieces: number, pocket = 0): number { return Math.max(0, pieces - pocket); }
/** The steps that the gear of this expedition adds to each roll. */
export function gearOf(match: Match): number { return match.rules.gear?.[match.expedition - 1] ?? 0; }

/** One gold piece. Its level is public and its value is hidden until the expedition that brings it home has ended. */
export interface Gold { level: number; value: number }
/** What is taken, carried and dropped as one: a single gold piece or a stash of several. */
export type Piece = Gold[];
/** A space of the trail: gold, or null for an empty pit. */
export type Space = Piece | null;

/** `place` is the digger's space on the trail, or null in the cabin. `back` is set once they have returned on this expedition. */
export interface Digger { place: number | null; turned: boolean; back: boolean; load: Piece[]; banked: Gold[][] }
export interface Seat { id: string; personId: string; name: string; removed: boolean; digger: Digger; /** Missing from matches saved before it was counted. */ tally?: Tally }
export type Phase = "roll" | "dig" | "bury";
export interface Turn { seatId: string; phase: Phase; lastActionAt: number }

/** What everyone saw happen. Events hold levels but never hidden values. */
export type GameEvent =
	/** `gear` is the steps that the gear adds to each roll; older events lack it. */
	| { type: "expedition"; expedition: number; gear?: number }
	| { type: "turn"; seatId: string; burnt: number; torches: number }
	/** `load` is the steps that the gold costs, and `gear` those that the gear adds. */
	| { type: "roll"; seatId: string; dice: number[]; load: number; gear?: number; turned: boolean; from: number | null; path: (number | null)[] }
	| { type: "home"; seatId: string; pieces: number }
	| { type: "take"; seatId: string; levels: number[] }
	| { type: "drop"; seatId: string; levels: number[] }
	| { type: "leave"; seatId: string }
	| { type: "skip"; seatId: string }
	| { type: "removed"; seatId: string }
	| { type: "wolves"; seatIds: string[] }
	| { type: "bury"; seatId: string; pieces: number }
	| { type: "results"; expedition: number }
	| { type: "end" };
export type LoggedEvent = GameEvent & { number: number };

/** How one seat did on an ended expedition. `lost` counts the gold pieces the wolves cost them, and `caught` is set also if they carried none; matches saved before it was recorded lack it. */
export interface SeatResult { seatId: string; gold: Gold[]; lost: number; caught?: true }
/** `stashes` holds the levels of the gold that was buried at the far end of the trail; matches saved before it was recorded lack it. */
export interface ExpeditionResult { expedition: number; seats: SeatResult[]; stashes?: number[][] }
export type EndReason = "finished" | "ended-by-host" | "too-few-players";

export interface Match {
	id: string; startedAt: number; endedAt: number | null; rules: Rules; seats: Seat[];
	expedition: number; torches: number; trail: Space[]; turn: Turn;
	/** Who started each expedition so far. Missing from matches saved before the order was drawn for each expedition. */
	starters?: string[];
	/** Set while the expedition is being cleared up: who has yet to bury gold. */
	ending: { queue: string[]; buried: Piece[]; lost: Record<string, number> } | null;
	/** Loads of players removed on this expedition; they are buried first. */
	abandoned: Piece[];
	results: ExpeditionResult[]; log: LoggedEvent[]; winnerSeatIds: string[]; endReason: EndReason | null;
}
export type GameAction =
	| { type: "roll"; turnBack: boolean }
	| { type: "take" }
	| { type: "drop"; piece: number }
	| { type: "leave" }
	| { type: "bury"; order: number[] };

function shuffle<T>(items: readonly T[], random: Random): T[] {
	const result = [...items];
	for (let index = result.length - 1; index > 0; index--) {
		const other = Math.min(index, Math.floor(random() * (index + 1)));
		[result[index], result[other]] = [result[other]!, result[index]!];
	}
	return result;
}
function rollDie(rules: Rules, random: Random): number {
	return rules.dieFaces[Math.min(rules.dieFaces.length - 1, Math.floor(random() * rules.dieFaces.length))]!;
}
function record(match: Match, event: GameEvent): void {
	match.log.push({ ...event, number: (match.log.at(-1)?.number ?? 0) + 1 });
	if (match.log.length > LOG_LIMIT) { match.log.splice(0, match.log.length - LOG_LIMIT); }
}
/** The seat's tally, started on first use. */
function tallyOf(seat: Seat): Tally { return seat.tally ??= { ...EMPTY_TALLY }; }
function levelsOf(piece: Piece): number[] { return piece.map(gold => gold.level); }
function freshDigger(banked: Gold[][]): Digger { return { place: null, turned: false, back: false, load: [], banked }; }

export function isEnded(match: Match): boolean { return match.endReason !== null; }
export function activeSeat(match: Match): Seat { return match.seats.find(seat => seat.id === match.turn.seatId)!; }
function liveSeats(match: Match): Seat[] { return match.seats.filter(seat => !seat.removed); }
function seatById(match: Match, seatId: string): Seat { return match.seats.find(seat => seat.id === seatId)!; }
/** The first live seat after `fromSeatId` in turn order that passes `wanted`, the seat itself last. */
function nextSeat(match: Match, fromSeatId: string, wanted: (seat: Seat) => boolean): Seat | null {
	const start = match.seats.findIndex(seat => seat.id === fromSeatId);
	for (let offset = 1; offset <= match.seats.length; offset++) {
		const seat = match.seats[(start + offset) % match.seats.length]!;
		if (!seat.removed && wanted(seat)) { return seat; }
	}
	return null;
}

export function createMatch(id: string, people: readonly Person[], random: Random, now: number, rules: Rules = rulesFor(people.length)): Match {
	requireCondition(people.length >= MIN_SEATS && people.length <= MAX_SEATS, "Peliin tarvitaan 2–6 pelaajaa.");
	requireCondition(new Set(people.map(person => person.id)).size === people.length, "Pelaajat eivät saa toistua.");
	const match: Match = {
		id, startedAt: now, endedAt: null, rules: structuredClone(rules),
		seats: people.map((person, index) => ({ id: `s${index}`, personId: person.id, name: person.name, removed: false, digger: freshDigger([]) })),
		expedition: 0, torches: rules.torches,
		trail: rules.levels.flatMap((values, index) => shuffle(values, random).map(value => [{ level: index + 1, value }])),
		turn: { seatId: "s0", phase: "roll", lastActionAt: now },
		ending: null, abandoned: [], results: [], log: [], winnerSeatIds: [], endReason: null
	};
	startExpedition(match, random, now);
	return match;
}

/** Draws a new turn order. Someone who has not started an expedition yet comes first; when all have, anyone but the latest starter. */
function drawOrder(match: Match, random: Random): void {
	const drawn = shuffle(liveSeats(match), random);
	const starters = match.starters ??= [];
	const first = drawn.find(seat => !starters.includes(seat.id)) ?? drawn.find(seat => seat.id !== starters.at(-1))!;
	starters.push(first.id);
	match.seats = [first, ...drawn.filter(seat => seat !== first), ...match.seats.filter(seat => seat.removed)];
}
function startExpedition(match: Match, random: Random, now: number): void {
	match.expedition++;
	match.torches = match.rules.torches;
	drawOrder(match, random);
	for (const seat of match.seats) { seat.digger = freshDigger([...seat.digger.banked, []]); }
	record(match, { type: "expedition", expedition: match.expedition, gear: gearOf(match) });
	startTurn(match, match.seats[0]!, now);
}
/** Passes the turn and burns the torches that the player's load costs. */
function startTurn(match: Match, seat: Seat, now: number): void {
	const burnt = Math.min(match.torches, weightOf(seat.digger.load.length, match.rules.pocket));
	match.torches -= burnt;
	tallyOf(seat).burnt += burnt;
	match.turn = { seatId: seat.id, phase: "roll", lastActionAt: now };
	record(match, { type: "turn", seatId: seat.id, burnt, torches: match.torches });
}
/** Ends the active turn: the next player out goes on, unless that was the expedition's last turn. */
function endTurn(match: Match, random: Random, now: number): void {
	const next = match.torches > 0 ? nextSeat(match, match.turn.seatId, seat => !seat.digger.back) : null;
	if (next) { startTurn(match, next, now); }
	else { endExpedition(match, random, now); }
}

/** The trail's spaces that hold a digger other than `seatId`. */
function takenSpaces(match: Match, seatId: string): Set<number> {
	return new Set(liveSeats(match).filter(seat => seat.id !== seatId && seat.digger.place !== null).map(seat => seat.digger.place!));
}
/** The spaces a digger steps on, in order, ending with null when they reach the cabin. Taken spaces are jumped over without being counted. */
export function walk(from: number | null, steps: number, homewards: boolean, taken: ReadonlySet<number>, trailLength: number): (number | null)[] {
	const path: (number | null)[] = [];
	let place = from ?? -1;
	while (path.length < steps) {
		place += homewards ? -1 : 1;
		if (place < 0) { path.push(null); break; }
		if (place >= trailLength) { break; }
		if (!taken.has(place)) { path.push(place); }
	}
	return path;
}

function comeHome(match: Match, seat: Seat): void {
	const { digger } = seat;
	const tally = tallyOf(seat);
	if (digger.load.length === 0) { tally.emptyReturns++; }
	else if (match.torches === 0) { tally.lastLight = true; }
	tally.stashesHome += digger.load.filter(piece => piece.length > 1).length;
	record(match, { type: "home", seatId: seat.id, pieces: digger.load.length });
	digger.banked.at(-1)!.push(...digger.load.flat());
	digger.load = []; digger.place = null; digger.back = true;
}
function roll(match: Match, seat: Seat, turnBack: boolean, random: Random, now: number): void {
	const { digger } = seat;
	if (turnBack) {
		requireCondition(digger.place !== null, "Olet vielä kämpällä. Lähde ensin hankeen.");
		requireCondition(!digger.turned, "Olet jo kääntynyt kämpälle.");
		digger.turned = true;
	}
	const dice = Array.from({ length: match.rules.dice }, () => rollDie(match.rules, random));
	const load = weightOf(digger.load.length, match.rules.pocket);
	const gear = gearOf(match);
	const steps = Math.max(0, dice.reduce((sum, die) => sum + die, 0) + gear - load);
	const path = walk(digger.place, steps, digger.turned, takenSpaces(match, seat.id), match.trail.length);
	record(match, { type: "roll", seatId: seat.id, dice, load, gear, turned: digger.turned, from: digger.place, path });
	const end = path.at(-1);
	if (steps === 0) { tallyOf(seat).stuck++; }
	if (end === match.trail.length - 1) { tallyOf(seat).farEnd = true; }
	if (end === null) { comeHome(match, seat); endTurn(match, random, now); return; }
	if (end !== undefined) { digger.place = end; }
	// Nobody can leave the cabin onto a full trail, so the expedition goes on without them.
	if (digger.place === null) { comeHome(match, seat); endTurn(match, random, now); return; }
	if (match.trail[digger.place] === null && digger.load.length === 0) { endTurn(match, random, now); return; }
	match.turn.phase = "dig"; match.turn.lastActionAt = now;
}

function dig(match: Match, seat: Seat, action: Exclude<GameAction, { type: "roll" | "bury" }>, random: Random, now: number): void {
	const { digger } = seat;
	const place = digger.place!;
	const here = match.trail[place] ?? null;
	if (action.type === "take") {
		requireCondition(here, "Kuopassa ei ole kultaa.");
		digger.load.push(here); match.trail[place] = null;
		tallyOf(seat).heaviest = Math.max(tallyOf(seat).heaviest, digger.load.length);
		record(match, { type: "take", seatId: seat.id, levels: levelsOf(here) });
	}
	else if (action.type === "drop") {
		requireCondition(here === null, "Kultaa voi jättää vain tyhjään kuoppaan.");
		const [piece] = digger.load.splice(action.piece, 1);
		requireCondition(piece, "Sinulla ei ole tätä kultaa.");
		match.trail[place] = piece;
		tallyOf(seat).dropped++;
		record(match, { type: "drop", seatId: seat.id, levels: levelsOf(piece) });
	}
	else { record(match, { type: "leave", seatId: seat.id }); }
	endTurn(match, random, now);
}

function endExpedition(match: Match, random: Random, now: number): void {
	const caught = liveSeats(match).filter(seat => seat.digger.place !== null).sort((a, b) => a.digger.place! - b.digger.place!);
	for (const seat of caught) { if (seat.digger.place! < DOORSTEP && seat.digger.load.length > 0) { tallyOf(seat).atTheDoor = true; } }
	if (caught.length) { record(match, { type: "wolves", seatIds: caught.map(seat => seat.id) }); }
	match.ending = {
		queue: caught.map(seat => seat.id), buried: [],
		lost: Object.fromEntries(caught.map(seat => [seat.id, seat.digger.load.flat().length]))
	};
	for (const piece of match.abandoned) { layPiece(match, piece); }
	match.abandoned = [];
	clearUp(match, random, now);
}
/** Adds a piece to the last stash while it fits, and otherwise starts a new one, so a carried stash stays together. */
export function layOnto<Item>(stashes: Item[][], piece: readonly Item[], stashSize: number): void {
	const last = stashes.at(-1);
	if (last && last.length + piece.length <= stashSize) { last.push(...piece); }
	else { stashes.push([...piece]); }
}
function layPiece(match: Match, piece: Piece): void { layOnto(match.ending!.buried, piece, match.rules.stashSize); }
/** Whether the order of burial could be told apart by someone looking at the trail. */
function orderMatters(load: readonly Piece[]): boolean {
	return new Set(load.map(piece => levelsOf(piece).join("+"))).size > 1;
}
/** The order in which the player picked their pieces up. */
function pickedOrder(seat: Seat): number[] { return seat.digger.load.map((_, index) => index); }
function buryLoad(match: Match, seat: Seat, order: readonly number[]): void {
	const { load } = seat.digger;
	if (load.length) { record(match, { type: "bury", seatId: seat.id, pieces: load.flat().length }); }
	for (const index of order) { layPiece(match, load[index]!); }
	seat.digger.load = []; seat.digger.place = null;
	match.ending!.queue.shift();
}
/** Buries what needs no decision, stops at a player who must choose an order, and then starts the next expedition or ends the match. */
function clearUp(match: Match, random: Random, now: number): void {
	const ending = match.ending!;
	const last = match.expedition >= match.rules.expeditions;
	while (ending.queue.length) {
		const seat = seatById(match, ending.queue[0]!);
		if (!last && orderMatters(seat.digger.load)) {
			match.turn = { seatId: seat.id, phase: "bury", lastActionAt: now };
			return;
		}
		buryLoad(match, seat, pickedOrder(seat));
	}
	match.trail = [...match.trail.filter(space => space !== null), ...ending.buried];
	match.results.push({
		expedition: match.expedition,
		seats: liveSeats(match).map(seat => ({ seatId: seat.id, gold: [...seat.digger.banked.at(-1)!], lost: ending.lost[seat.id] ?? 0, ...(seat.id in ending.lost ? { caught: true as const } : {}) })),
		stashes: ending.buried.map(levelsOf)
	});
	record(match, { type: "results", expedition: match.expedition });
	match.ending = null;
	if (last || match.trail.length === 0) {
		match.winnerSeatIds = standings(match).filter((entry, _index, all) => compareScores(entry, all[0]!) === 0).map(entry => entry.seat.id);
		finish(match, "finished", now);
		return;
	}
	startExpedition(match, random, now);
}
function finish(match: Match, reason: EndReason, now: number): void {
	match.endReason = reason; match.endedAt = now;
	record(match, { type: "end" });
}

export interface Standing { seat: Seat; score: number; perLevel: number[] }
function compareScores(a: Standing, b: Standing): number {
	if (a.score !== b.score) { return b.score - a.score; }
	for (let level = a.perLevel.length - 1; level >= 0; level--) {
		if (a.perLevel[level] !== b.perLevel[level]) { return b.perLevel[level]! - a.perLevel[level]!; }
	}
	return 0;
}
/** The players still in the match, best first: by points, then by the most gold of the highest level. */
export function standings(match: Match): Standing[] {
	return liveSeats(match).map(function (seat) {
		const gold = seat.digger.banked.flat();
		return { seat, score: gold.reduce((sum, piece) => sum + piece.value, 0), perLevel: match.rules.levels.map((_, index) => gold.filter(piece => piece.level === index + 1).length) };
	}).sort(compareScores);
}

export function applyAction(original: Match, seatId: string, action: GameAction, random: Random, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	requireCondition(original.seats.some(seat => seat.id === seatId && !seat.removed), "Et ole tässä pelissä.");
	requireCondition(original.turn.seatId === seatId, "Ei ole sinun vuorosi.");
	const match = structuredClone(original);
	const seat = seatById(match, seatId);
	const { phase } = match.turn;
	if (action.type === "roll") {
		requireCondition(phase === "roll", phase === "dig" ? "Päätä ensin, mitä teet tällä paikalla." : "Hautaa ensin kultasi.");
		roll(match, seat, action.turnBack, random, now);
	}
	else if (action.type === "bury") {
		requireCondition(phase === "bury", "Nyt ei haudata kultaa.");
		const { order } = action;
		requireCondition(order.length === seat.digger.load.length && seat.digger.load.every((_, index) => order.includes(index)), "Valitse jokaiselle kullalle paikka.");
		buryLoad(match, seat, order);
		clearUp(match, random, now);
	}
	else {
		requireCondition(phase === "dig", phase === "roll" ? "Heitä ensin noppia." : "Hautaa ensin kultasi.");
		dig(match, seat, action, random, now);
	}
	return match;
}

/** Host skips the active player: they stay in place, or bury their gold in the order they picked it up. */
export function skipTurn(original: Match, random: Random, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	const seat = activeSeat(match);
	if (match.turn.phase === "bury") {
		buryLoad(match, seat, pickedOrder(seat));
		clearUp(match, random, now);
		return match;
	}
	record(match, { type: "skip", seatId: seat.id });
	endTurn(match, random, now);
	return match;
}

/** Takes a player out: their banked gold leaves the match, and what they carry is buried when the expedition ends. */
export function removeSeat(original: Match, seatId: string, random: Random, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	const seat = match.seats.find(candidate => candidate.id === seatId && !candidate.removed);
	requireCondition(seat, "Pelaajaa ei ole pelissä.");
	const { load } = seat.digger;
	seat.removed = true;
	record(match, { type: "removed", seatId });
	if (match.ending) {
		// The wolves have already come, so the gold goes straight to the far end.
		for (const piece of load) { layPiece(match, piece); }
		match.ending.queue = match.ending.queue.filter(id => id !== seatId);
	}
	else { match.abandoned.push(...load); }
	seat.digger.load = []; seat.digger.place = null;
	if (liveSeats(match).length < MIN_SEATS) { finish(match, "too-few-players", now); return match; }
	if (match.turn.seatId !== seatId) { return match; }
	if (match.ending) { clearUp(match, random, now); }
	else { endTurn(match, random, now); }
	return match;
}

export function endMatch(original: Match, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	finish(match, "ended-by-host", now);
	return match;
}
