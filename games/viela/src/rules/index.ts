import { requireCondition, type Person, type Random } from "@takahuone/kit";

export const PUBS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type PubNumber = typeof PUBS[number];
/** Rounds (column height) of each pub. */
export const ROUNDS: Readonly<Record<PubNumber, number>> = { 2: 3, 3: 5, 4: 7, 5: 9, 6: 11, 7: 13, 8: 11, 9: 9, 10: 7, 11: 5, 12: 3 };
export const PINTS_PER_TURN = 3;
export const REGULARS_TO_WIN = 3;
export const MIN_SEATS = 2;
export const MAX_SEATS = 6;
/** Number of passing-out flavour lines; the web strings module holds the texts. */
export const FLAVOUR_COUNT = 4;
/** How many finished turns the match log keeps; older ones are dropped. */
export const LOG_LIMIT = 200;
/** Perinteinen (classic), Pikakierros (speed: pints jump rivals' coasters) and Varattu pöytä (blocking: a taxi from a round a rival holds banks one round less). */
export const GAME_MODES = ["classic", "speed", "blocking"] as const;
export type GameMode = typeof GAME_MODES[number];

export interface Seat { id: string; personId: string; name: string; removed: boolean }
export interface Pub { coasters: Partial<Record<string, number>>; regularOf: string | null }
export type Pints = Partial<Record<number, number>>;
export interface Option { pairing: number; pubs: number[] }
/** `rose` is how many rounds each chosen pub's pint climbed, which a Pikakierros jump makes more than its dice steps; rolls recorded before it existed lack it. */
export interface RollRecord { dice: number[]; chosen: number[] | null; rose?: Partial<Record<number, number>> }
/** How many rounds a chosen roll moved `pub`'s pint up. */
export function roundsRisen(roll: RollRecord, pub: number): number {
	return roll.rose?.[pub] ?? roll.chosen?.filter(chosen => chosen === pub).length ?? 0;
}
export type TurnEnd = "taxi" | "passed-out" | "skipped" | "won" | "removed";
/** A pint that a taxi in Varattu pöytä banks one round below its own round `from`, since a rival's coaster holds that; from round 1 nothing is banked. */
export interface Slip { pub: number; from: number }
/** `banked` counts the rounds a taxi or win moved the seat's coasters up; entries logged before it existed lack it. `slipped` is there only when pints slipped. */
export interface TurnLogEntry { seatId: string; name: string; rolls: RollRecord[]; end: TurnEnd; flavour: number | null; claimed: number[]; banked?: number; slipped?: Slip[]; durationMs?: number }
export interface Turn {
	seatId: string; phase: "roll" | "choose" | "decide"; lastActionAt: number; startedAt?: number;
	dice: number[] | null; options: Option[]; pints: Pints; rolls: RollRecord[];
}
export interface Match {
	id: string; startedAt: number; endedAt: number | null; seats: Seat[];
	/** Missing in matches saved before modes existed, which play classic. */
	mode?: GameMode;
	pubs: Record<number, Pub>; turn: Turn; log: TurnLogEntry[];
	/** Who began the night and how many times the turn has gone round the table, from 1; missing in matches saved before they existed. */
	starterSeatId?: string; lap?: number;
	winnerSeatId: string | null; endReason: "won" | "ended-by-host" | "too-few-players" | null;
}
export type GameAction = { type: "roll" } | { type: "choose"; option: number } | { type: "taxi" };

export function isPub(value: number): value is PubNumber {
	return (PUBS as readonly number[]).includes(value);
}
function rounds(pub: number): number {
	requireCondition(isPub(pub), "Tuntematon kuppila.");
	return ROUNDS[pub];
}
function rollDie(random: Random): number {
	const value = Math.floor(random() * 6) + 1;
	requireCondition(value >= 1 && value <= 6, "Virheellinen satunnaisluku.");
	return value;
}

/** How many times the turn has gone round the table, the lap under way included. */
export function lapOf(match: Match): number { return match.lap ?? Math.floor(match.log.length / match.seats.length) + 1; }
/** Whether the turn passing from one seat to the next comes round to the one who began the night, or past their removed seat. */
export function startsLap(match: Match, fromSeatId: string, toSeatId: string): boolean {
	const index = (seatId: string): number => match.seats.findIndex(seat => seat.id === seatId);
	const starter = index(match.starterSeatId ?? match.log[0]?.seatId ?? fromSeatId);
	const place = (seatId: string): number => (index(seatId) - starter + match.seats.length) % match.seats.length;
	return place(toSeatId) <= place(fromSeatId);
}
export function modeOf(match: Match): GameMode { return match.mode ?? "classic"; }
export function createMatch(id: string, people: readonly Person[], random: Random, now: number, mode: GameMode = "classic"): Match {
	requireCondition(people.length >= MIN_SEATS && people.length <= MAX_SEATS, "Peliin tarvitaan 2–6 pelaajaa.");
	requireCondition(new Set(people.map(p => p.id)).size === people.length, "Pelaajat eivät saa toistua.");
	const seats: Seat[] = people.map((person, index) => ({ id: `s${index}`, personId: person.id, name: person.name, removed: false }));
	const pubs: Record<number, Pub> = {};
	for (const pub of PUBS) { pubs[pub] = { coasters: {}, regularOf: null }; }
	const starter = seats[Math.min(seats.length - 1, Math.floor(random() * seats.length))]!;
	return {
		id, startedAt: now, endedAt: null, seats, mode, pubs, log: [], winnerSeatId: null, endReason: null,
		turn: freshTurn(starter.id, now), starterSeatId: starter.id, lap: 1
	};
}
function freshTurn(seatId: string, now: number): Turn {
	return { seatId, phase: "roll", startedAt: now, lastActionAt: now, dice: null, options: [], pints: {}, rolls: [] };
}

/** The three ways to split four dice into two pairs, as pairs of sums. */
export function pairings(dice: readonly number[]): [number, number][] {
	requireCondition(dice.length === 4, "Noppia pitää olla neljä.");
	const [a, b, c, d] = dice as [number, number, number, number];
	return [[a + b, c + d], [a + c, b + d], [a + d, b + c]];
}

/** Advances one pub by one round in `pints` if legal; returns whether it moved. */
function step(match: Match, seatId: string, pints: Pints, pub: number): boolean {
	const state = match.pubs[pub];
	if (!state || state.regularOf !== null) { return false; }
	const current = pints[pub];
	if (current === undefined && Object.keys(pints).length >= PINTS_PER_TURN) { return false; }
	const from = current ?? state.coasters[seatId] ?? 0;
	const top = rounds(pub);
	if (from >= top) { return false; }
	let next = from + 1;
	if (modeOf(match) === "speed") {
		const taken = rivalRounds(state, seatId);
		while (next < top && taken.has(next)) { next++; }
	}
	pints[pub] = next;
	return true;
}
/** The rounds other seats' coasters hold in a pub; removed seats have none left. */
function rivalRounds(pub: Pub, seatId: string): Set<number> {
	const taken = new Set<number>();
	for (const [owner, round] of Object.entries(pub.coasters)) {
		if (owner !== seatId && round !== undefined) { taken.add(round); }
	}
	return taken;
}
/** In Varattu pöytä, the active seat's pints on rounds that a rival's coaster already holds: a taxi now banks each of them one round lower. */
export function taxiSlips(match: Match): Slip[] {
	if (modeOf(match) !== "blocking") { return []; }
	return Object.entries(match.turn.pints)
		.map(([pub, round]) => ({ pub: Number(pub), from: round ?? 0 }))
		.filter(({ pub, from }) => rivalRounds(match.pubs[pub]!, match.turn.seatId).has(from));
}
function tryMove(match: Match, seatId: string, pints: Pints, pubs: readonly number[]): Pints | null {
	const next = { ...pints };
	for (const pub of pubs) {
		if (!step(match, seatId, next, pub)) { return null; }
	}
	return next;
}

/** Where the active seat's pints would stand after moving `pubs`, or null when the move is illegal; for previews. */
export function previewMove(match: Match, pubs: readonly number[]): Pints | null {
	return tryMove(match, match.turn.seatId, match.turn.pints, pubs);
}

/** Legal options for the active seat for the given dice, without duplicates. */
export function legalOptions(match: Match, dice: readonly number[]): Option[] {
	const seatId = match.turn.seatId;
	const pints = match.turn.pints;
	const options: Option[] = [];
	const seen = new Set<string>();
	function add(pairing: number, pubs: number[]): void {
		const key = [...pubs].sort((x, y) => x - y).join("+");
		if (seen.has(key)) { return; }
		seen.add(key);
		options.push({ pairing, pubs });
	}
	pairings(dice).forEach(function ([a, b], pairing) {
		if (tryMove(match, seatId, pints, [a, b])) {
			add(pairing, [a, b]);
			return;
		}
		const aAlone = tryMove(match, seatId, pints, [a]) !== null;
		const bAlone = a !== b && tryMove(match, seatId, pints, [b]) !== null;
		if (aAlone) { add(pairing, [a]); }
		if (bAlone) { add(pairing, [b]); }
	});
	return options;
}

/** Why a sum cannot move a pint: its pub has a regular, the pint is already on the last round, or no free pint is left. */
export type PairBlock = "claimed" | "top" | "no-pint";
/** One of a roll's three pairings: its sums, the moves it allows (two when either sum, but not both, can be played),
 * and for each sum why it cannot be played, or null when it can. */
export interface PairingChoice { pairing: number; sums: readonly [number, number]; moves: number[][]; blocks: readonly [PairBlock | null, PairBlock | null] }

function blockOf(match: Match, seatId: string, pints: Pints, pub: number): PairBlock {
	const state = match.pubs[pub]!;
	if (state.regularOf !== null) { return "claimed"; }
	const current = pints[pub];
	return current === undefined && Object.keys(pints).length >= PINTS_PER_TURN ? "no-pint" : "top";
}

/** The roll's three pairings for the interface, with the same moves as `legalOptions` but without dropping duplicates. */
export function pairingChoices(match: Match, dice: readonly number[]): PairingChoice[] {
	const seatId = match.turn.seatId;
	const pints = match.turn.pints;
	return pairings(dice).map(function ([a, b], pairing): PairingChoice {
		const sums = [a, b] as const;
		if (tryMove(match, seatId, pints, sums)) { return { pairing, sums, moves: [[a, b]], blocks: [null, null] }; }
		const aAlone = tryMove(match, seatId, pints, [a]);
		const bAlone = a !== b ? tryMove(match, seatId, pints, [b]) : null;
		if (aAlone && bAlone) { return { pairing, sums, moves: [[a], [b]], blocks: [null, null] }; }
		if (aAlone) { return { pairing, sums, moves: [[a]], blocks: [null, blockOf(match, seatId, aAlone, b)] }; }
		if (bAlone) { return { pairing, sums, moves: [[b]], blocks: [blockOf(match, seatId, bAlone, a), null] }; }
		return { pairing, sums, moves: [], blocks: [blockOf(match, seatId, pints, a), blockOf(match, seatId, pints, b)] };
	});
}

/** The chance that the active seat's next roll has no legal move, given its pints and the board. */
export function passOutChance(match: Match): number {
	let stuck = 0;
	const dice = [1, 1, 1, 1];
	for (let roll = 0; roll < 1296; roll++) {
		let rest = roll;
		for (let index = 0; index < 4; index++) { dice[index] = rest % 6 + 1; rest = Math.floor(rest / 6); }
		if (legalOptions(match, dice).length === 0) { stuck++; }
	}
	return stuck / 1296;
}

export function activeSeat(match: Match): Seat {
	return match.seats.find(seat => seat.id === match.turn.seatId)!;
}
export function isEnded(match: Match): boolean { return match.endReason !== null; }
export function regulars(match: Match, seatId: string): number[] {
	return Object.entries(match.pubs).filter(([, pub]) => pub.regularOf === seatId).map(([number]) => Number(number));
}
function liveSeats(match: Match): Seat[] { return match.seats.filter(seat => !seat.removed); }
function nextSeatId(match: Match, fromSeatId: string): string {
	const index = match.seats.findIndex(seat => seat.id === fromSeatId);
	for (let offset = 1; offset <= match.seats.length; offset++) {
		const seat = match.seats[(index + offset) % match.seats.length]!;
		if (!seat.removed) { return seat.id; }
	}
	return fromSeatId;
}
function endTurn(match: Match, end: TurnEnd, now: number, extra: { flavour?: number; claimed?: number[]; banked?: number; slipped?: Slip[] } = {}): void {
	const seat = activeSeat(match);
	const { startedAt, rolls } = match.turn;
	// Older saved turns do not have a known start time.
	const durationMs = startedAt === undefined || startedAt > now ? undefined : now - startedAt;
	const lap = lapOf(match);
	match.log.push({
		seatId: seat.id, name: seat.name, rolls, end,
		flavour: extra.flavour ?? null, claimed: extra.claimed ?? [],
		...(extra.banked === undefined ? {} : { banked: extra.banked }),
		...(extra.slipped?.length ? { slipped: extra.slipped } : {}),
		...(durationMs === undefined ? {} : { durationMs }),
	});
	if (match.log.length > LOG_LIMIT) { match.log.splice(0, match.log.length - LOG_LIMIT); }
	if (end === "won") {
		match.turn = { ...freshTurn(seat.id, now), phase: "roll" };
		return;
	}
	const next = nextSeatId(match, seat.id);
	match.lap = lap + (startsLap(match, seat.id, next) ? 1 : 0);
	match.turn = freshTurn(next, now);
}

export function applyAction(original: Match, seatId: string, action: GameAction, random: Random, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const seat = original.seats.find(candidate => candidate.id === seatId && !candidate.removed);
	requireCondition(seat, "Et ole tässä pelissä.");
	requireCondition(original.turn.seatId === seatId, "Ei ole sinun vuorosi.");
	const match = structuredClone(original);
	const turn = match.turn;
	if (action.type === "roll") {
		requireCondition(turn.phase === "roll" || turn.phase === "decide", "Valitse ensin, mihin kuppiloihin etenet.");
		const dice = [rollDie(random), rollDie(random), rollDie(random), rollDie(random)];
		const options = legalOptions(match, dice);
		turn.rolls.push({ dice, chosen: null });
		turn.lastActionAt = now;
		if (options.length === 0) {
			const flavour = Math.min(FLAVOUR_COUNT - 1, Math.floor(random() * FLAVOUR_COUNT));
			turn.dice = dice;
			endTurn(match, "passed-out", now, { flavour });
			return match;
		}
		turn.phase = "choose"; turn.dice = dice; turn.options = options;
		return match;
	}
	if (action.type === "choose") {
		requireCondition(turn.phase === "choose", "Heitä ensin noppia.");
		const option = turn.options[action.option];
		requireCondition(option, "Tätä vaihtoehtoa ei ole.");
		const moved = tryMove(match, seatId, turn.pints, option.pubs);
		requireCondition(moved, "Siirto ei ole sallittu.");
		const rose: Partial<Record<number, number>> = {};
		for (const pub of new Set(option.pubs)) { rose[pub] = moved[pub]! - (turn.pints[pub] ?? match.pubs[pub]!.coasters[seatId] ?? 0); }
		turn.pints = moved;
		const roll = turn.rolls[turn.rolls.length - 1]!;
		roll.chosen = option.pubs; roll.rose = rose;
		turn.phase = "decide"; turn.options = []; turn.lastActionAt = now;
		// A choice that makes a third regular pub certain wins at once: the pints bank as a taxi would bank them.
		const completing = Object.entries(turn.pints).filter(([key, round]) => round !== undefined && round >= rounds(Number(key))).length;
		if (regulars(match, seatId).length + completing >= REGULARS_TO_WIN) { bankPints(match, seatId, now); }
		return match;
	}
	requireCondition(turn.phase === "decide", turn.phase === "roll" ? "Heitä ainakin kerran ennen taksia." : "Valitse ensin, mihin kuppiloihin etenet.");
	bankPints(match, seatId, now);
	return match;
}

/** Turns the active seat's pints into coasters, one round lower where Varattu pöytä finds the place taken, claims completed pubs, and ends the turn as a taxi or a win. */
function bankPints(match: Match, seatId: string, now: number): void {
	const turn = match.turn;
	const claimed: number[] = [];
	let banked = 0;
	const slipped = taxiSlips(match);
	for (const [key, round] of Object.entries(turn.pints)) {
		const pubNumber = Number(key);
		const pub = match.pubs[pubNumber]!;
		const landed = (round ?? 0) - (slipped.some(slip => slip.pub === pubNumber) ? 1 : 0);
		banked += landed - (pub.coasters[seatId] ?? 0);
		// Only a pint on the first round slips to nothing, and then the seat had no coaster here either.
		if (landed > 0) { pub.coasters[seatId] = landed; }
		if (round !== undefined && round >= rounds(pubNumber)) {
			pub.regularOf = seatId;
			pub.coasters = { [seatId]: round };
			claimed.push(pubNumber);
		}
	}
	turn.lastActionAt = now;
	if (regulars(match, seatId).length >= REGULARS_TO_WIN) {
		endTurn(match, "won", now, { claimed, banked, slipped });
		match.winnerSeatId = seatId; match.endReason = "won"; match.endedAt = now;
		return;
	}
	endTurn(match, "taxi", now, { claimed, banked, slipped });
}

/** Host skips the active seat's turn: pints are discarded, coasters kept. */
export function skipTurn(original: Match, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	endTurn(match, "skipped", now);
	return match;
}

/** Permanently removes a seat: coasters removed, regular pubs reopened. */
export function removeSeat(original: Match, seatId: string, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	const seat = match.seats.find(candidate => candidate.id === seatId && !candidate.removed);
	requireCondition(seat, "Pelaajaa ei ole pelissä.");
	for (const pub of Object.values(match.pubs)) {
		delete pub.coasters[seatId];
		if (pub.regularOf === seatId) { pub.regularOf = null; pub.coasters = {}; }
	}
	const wasActive = match.turn.seatId === seatId;
	if (wasActive) { endTurn(match, "removed", now); }
	seat.removed = true;
	if (liveSeats(match).length < MIN_SEATS) {
		match.endReason = "too-few-players"; match.endedAt = now;
		return match;
	}
	if (match.turn.seatId === seatId) { match.turn = freshTurn(nextSeatId(match, seatId), now); }
	return match;
}

export function endMatch(original: Match, now: number): Match {
	requireCondition(!isEnded(original), "Peli on jo päättynyt.");
	const match = structuredClone(original);
	match.endReason = "ended-by-host"; match.endedAt = now;
	return match;
}
