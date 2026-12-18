import { CoasterImage } from "@takahuone/kit/web";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { animate } from "motion";
import { lapOf, PINTS_PER_TURN, PUBS, ROUNDS, modeOf, pairingChoices, pairings, previewMove, roundsRisen, startsLap, taxiSlips, type GameAction, type Match, type Option, type PairBlock, type PairingChoice, type Pints, type Seat, type Slip, type TurnLogEntry } from "../rules/index";
import { drinkOf, GENTLEMEN, PLAYER_COLOURS, SKIP_AFTER_MS, type LobbyChoice, type LobbyView, type PlayerLook } from "../protocol";
import { TurnCall, Tutorial, zoomOf, type TableProps } from "@takahuone/kit/web";
import { DrinkGlass } from "./DrinkGlass";
import { drinkVariables } from "./drinks";
import { LESSONS } from "./lessons";
import { FI } from "./strings.fi";
import { asset } from "./assets";
import { Coaster } from "./Coaster";
import { grimeStyle } from "./grime";
import { animatePint, burstCaps, dropShutter, flipDuration, flipPints, FLY_OFF_MS, flyOffCoasters, motionReduced, PINT_HOP_MS, ringBell, SLIP_HIT_MS, slipCoasters, SPILL_MS, spillPint, sweepTaxi } from "./effects/motion";
import { useTableEvents, type RivalCoaster, type TableEvent } from "./effects/events";
import { diceStage } from "./effects/dice-gl";
import { DiceTray, flyDice, FLY_MS, READ_MS, RISKY_CHANCE, throwTimings, type Thrown } from "./effects/dice";
import { tableAudio, TAXI_GAIN, VIBRATE_LAND, VIBRATE_PASS_OUT } from "./effects/audio";
import { flagTurnInBackground } from "./effects/handoff";
import { Guides } from "./effects/guides";
import { nightRecap, type Recap, type RecapAward } from "./recap";
import { placeOutcomeOnPhone, showSectionOnPhone, useBoardFit } from "./effects/layout";

const DIE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"] as const;

/** Where the pints would stand after choosing `option`, by the same step rule the server applies, Pikakierros jumps included. */
export function previewPints(game: Match, option: Option): Pints {
	return previewMove(game, option.pubs) ?? { ...game.turn.pints };
}

const PAIR_DICE = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]] as const;

export interface OptionPair { dice: readonly [number, number]; indices: readonly [number, number]; sum: number; used: boolean }

/** The two dice pairs behind `option`, marking a pair unused when only the other sum moves a pint. */
export function optionPairs(dice: readonly number[], option: Option): OptionPair[] {
	const left = [...option.pubs];
	return PAIR_DICE[option.pairing]!.map(function ([first, second], index) {
		const sum = pairings(dice)[option.pairing]![index]!;
		const at = left.indexOf(sum);
		if (at >= 0) { left.splice(at, 1); }
		return { dice: [dice[first]!, dice[second]!] as const, indices: [first, second] as const, sum, used: at >= 0 };
	});
}
function pubName(pub: number): string { return FI.pubs[pub] ?? String(pub); }
function slippedText(slips: readonly Slip[]): string { return FI.table.slipped(slips.map(slip => pubName(slip.pub))); }

const TURN_END_VERBS = {
	"taxi": FI.table.logTaxi, "passed-out": FI.table.logPassedOut, "skipped": FI.table.logSkipped,
	"won": FI.table.logWon, "removed": FI.table.logRemoved,
} as const;

function turnEndText(entry: TurnLogEntry): string {
	const verb = TURN_END_VERBS[entry.end];
	const claimed = entry.claimed.map(pubName).join(", ");
	return FI.table.turnResult(entry.name, verb, claimed);
}

export function Table({ room, command, busy, reduced, serverOffset, askConfirmation, tutorial, stopTutorial }: TableProps<Match, LobbyView, GameAction, LobbyChoice>): ReactElement {
	const game = room.match!;
	const running = game.endReason === null;
	const host = room.hostId === room.me;
	const turn = game.turn;
	const [hoveredChoice, setHoveredChoice] = useState<number | null>(null);
	const [focusedChoice, setFocusedChoice] = useState<number | null>(null);
	const [touchChoice, setTouchChoice] = useState<number | null>(null);
	const confirmChoice = useRef<HTMLButtonElement>(null);
	const [outcome, setOutcome] = useState<TurnLogEntry | null>(null);
	// The pints of a turn that just passed out, kept on the board while they tip over and slide back down.
	const [spill, setSpill] = useState<{ seatId: string; pints: Pints; start: number } | null>(null);
	const [rolling, setRolling] = useState(false);
	// The options appear where Vielä yhdet was, so they ignore clicks for a moment after a roll:
	// a double-click on the roll button must not also pick an option.
	const [armedRolls, setArmedRolls] = useState(turn.rolls.length);
	const armed = armedRolls >= turn.rolls.length;
	const [ownerShown, setOwnerShown] = useState<number | null>(null);
	// The thrown dice on the bar top, and whether the options still wait for them to fly in.
	const [thrown, setThrown] = useState<Thrown | null>(null);
	const [trayLeaving, setTrayLeaving] = useState(false);
	const [throwing, setThrowing] = useState(false);
	const [blackout, setBlackout] = useState(false);
	/** The player who is passing out. The table stays with them until it is over, and only then turns to the next player. */
	const [asleep, setAsleep] = useState<string | null>(null);
	// A taxi's pints flipping into coasters, rivals' coasters flying off claimed pubs and a crowning's bottle caps.
	const [flip, setFlip] = useState<{ seatId: string; pints: Pints } | null>(null);
	const [flying, setFlying] = useState<{ pub: number; rivals: readonly RivalCoaster[]; delay: number }[]>([]);
	const [crowned, setCrowned] = useState<string | null>(null);
	const [caps, setCaps] = useState(false);
	// When the latest throw's dice settle, and when the latest taxi's flips end, in ms from that event.
	const throwEnds = useRef(0);
	// How long the latest throw takes for those who watch it in motion, even if this viewer does not.
	const throwLasts = useRef(0);
	// The earliest moment for the first roll of the viewer's turn.
	const rollAt = useRef(performance.now() + FIRST_ROLL_MS);
	// When the latest pass-out's spill and blackout end, and the events held back until then, so a new turn never runs over them.
	const calmAt = useRef(0);
	const held = useRef<TableEvent[]>([]);
	const flipEnds = useRef(0);
	// Effect timers; the outcome ones are replaced whenever another turn ends.
	const timers = useRef<number[]>([]);
	const outcomeTimers = useRef<number[]>([]);
	function later(ms: number, action: () => void, group = timers): void { group.current.push(window.setTimeout(action, ms)); }
	useEffect(function () {
		const general = timers.current;
		const outcomes = outcomeTimers.current;
		return function () { general.forEach(clearTimeout); outcomes.forEach(clearTimeout); };
	}, []);
	function lookOfId(seatId: string): PlayerLook | null {
		const seat = game.seats.find(candidate => candidate.id === seatId);
		return seat ? lookOf(seat) : null;
	}
	function lookOf(seat: Seat): PlayerLook {
		const index = game.seats.indexOf(seat);
		return room.lobby.looks[seat.personId] ?? { colour: index, gentleman: index };
	}
	function online(seat: Seat): boolean { return room.members.find(m => m.id === seat.personId)?.online ?? false; }
	const active = game.seats.find(seat => seat.id === (asleep ?? turn.seatId))!;
	// The turn whose player has been idle long enough to skip; one timer per turn instead of a ticking clock.
	const [idleSince, setIdleSince] = useState<number | null>(null);
	useEffect(function () {
		const lastActionAt = turn.lastActionAt;
		const timer = window.setTimeout(() => setIdleSince(lastActionAt), Math.max(0, lastActionAt + SKIP_AFTER_MS - (Date.now() + serverOffset)) + 50);
		return function () { window.clearTimeout(timer); };
	}, [turn.lastActionAt, serverOffset]);
	const mySeat = game.seats.find(seat => seat.personId === room.me && !seat.removed);
	const myTurn = running && !asleep && mySeat?.id === active.id;
	/** Everyone who follows the match right now without a seat in it. */
	const spectators = room.members.filter(member => member.online && !game.seats.some(seat => seat.personId === member.id && !seat.removed));
	// A player who is passing out is still on the lap their turn belonged to.
	const lap = lapOf(game) - (asleep && asleep !== turn.seatId && startsLap(game, asleep, turn.seatId) ? 1 : 0);
	const taxiWouldSlip = myTurn && turn.phase === "decide" && taxiSlips(game).length > 0;
	const latestRoll = turn.rolls.findLast(roll => roll.chosen?.length);
	const latestChoice = latestRoll?.chosen;
	const confirmed = running && turn.phase === "decide" && latestChoice?.length
		? `${turn.seatId}:${turn.rolls.length}:${turn.lastActionAt}`
		: null;
	const board = useRef<HTMLElement>(null);
	const table = useRef<HTMLElement>(null);
	const controls = useRef<HTMLElement>(null);
	const showcase = useRef<HTMLDivElement>(null);
	useBoardFit(table, controls);
	// On phones a pop-up covers the turn panel, which is idle while it shows, so the board stays in view.
	useLayoutEffect(function () { if (outcome) { placeOutcomeOnPhone(table.current, controls.current); } }, [outcome]);
	// Phones open on the board during play, then bring the celebration into view when the night ends.
	useLayoutEffect(function () { showSectionOnPhone(showcase.current ?? board.current); }, [running]);
	/** The log gives away that a player passed out, so it waits until their dice have settled. */
	const log = asleep && thrown ? game.log.slice(0, -1) : game.log;
	const latestEnd = log.at(-1);
	const result = latestChoice?.length
		? FI.table.moveResult(active.name, [...new Set(latestChoice)].map(pub => `${pubName(pub)} +${roundsRisen(latestRoll!, pub)}`))
		: latestEnd ? turnEndText(latestEnd) : "";
	function showOutcome(entry: TurnLogEntry, delay = 0): void {
		outcomeTimers.current.forEach(clearTimeout);
		outcomeTimers.current = [];
		later(delay, () => setOutcome(entry), outcomeTimers);
		later(delay + (reduced ? 1200 : 2600), () => setOutcome(null), outcomeTimers);
	}
	function throwRoll(event: Extract<TableEvent, { type: "roll" }>, motion: boolean, mine: boolean): void {
		const rolls = game.turn.rolls.length;
		const throwing = { key: Date.now(), dice: event.dice, risky: event.risk >= RISKY_CHANCE, passedOut: event.passedOut };
		const { impacts, settle } = throwTimings(throwing);
		throwLasts.current = settle;
		if (running && mine && !event.passedOut) { showSectionOnPhone(board.current); }
		if (!motion) {
			throwEnds.current = 0;
			tableAudio.play("land");
			if (mine) { tableAudio.vibrate(VIBRATE_LAND); }
			if (!event.passedOut) { later(OPTIONS_ARM_MS, () => setArmedRolls(current => Math.max(current, rolls))); }
			return;
		}
		throwEnds.current = settle;
		setThrown(throwing);
		setTrayLeaving(false);
		tableAudio.play("rattle");
		impacts.forEach(at => tableAudio.play("land", at, 0.8));
		if (throwing.risky) { tableAudio.play("land", settle - 60); }
		if (mine) { later(settle, () => tableAudio.vibrate(VIBRATE_LAND)); }
		if (event.passedOut) {
			later(settle + 300, () => setThrown(null));
			return;
		}
		setThrowing(true);
		setRolling(true);
		later(settle + READ_MS, function () {
			setTrayLeaving(true);
			flyDice(board.current?.querySelector(".tray") ?? null, controls.current?.querySelector(".turn-controls__live .options") ?? null);
		});
		later(settle + READ_MS + FLY_MS, function () {
			setThrowing(false);
			setRolling(false);
			setThrown(null);
			setArmedRolls(current => Math.max(current, rolls));
		});
	}
	function movePints(event: Extract<TableEvent, { type: "move" }>, motion: boolean): void {
		const hops = Math.max(0, ...Object.values(event.steps));
		const ring = motion ? hops * PINT_HOP_MS : 0;
		if (motion) {
			Array.from(board.current!.querySelectorAll<HTMLElement>("[data-move-steps]")).forEach(animatePint);
			for (let hop = 0; hop < hops; hop++) { tableAudio.play("clink", (hop + 0.88) * PINT_HOP_MS); }
			event.lastCall.forEach(pub => ringBell(board.current!.querySelector(`.pub--${pub} .pub__bell`), ring));
		}
		else { tableAudio.play("clink"); }
		if (event.lastCall.length) { tableAudio.play("bell", ring); }
	}
	function passOut(event: Extract<TableEvent, { type: "passOut" }>, motion: boolean): void {
		setSpill(null);
		const start = motion ? throwEnds.current : 0;
		const pints = Object.keys(event.pints).length > 0;
		const spills = motion && pints;
		const shown = start + (spills ? SPILL_MS : 0);
		// The next player waits for the passed-out one even when only others see it happen.
		rollAt.current = performance.now() + throwLasts.current + (pints ? SPILL_MS : 0) + BLACKOUT_MS;
		tableAudio.play("passOut", start);
		tableAudio.duck(shown + 2600);
		if (event.seatId === mySeat?.id) { later(start, () => tableAudio.vibrate(VIBRATE_PASS_OUT)); }
		// showOutcome replaces the outcome timers, so it goes before the spill's own clean-up timer.
		showOutcome(event.entry, shown);
		if (spills) {
			// Instead of hopping up, the pints fall over and run back down; the pop-up follows once they have.
			setSpill({ seatId: event.seatId, pints: event.pints, start });
			later(shown + 400, () => setSpill(null), outcomeTimers);
		}
		if (motion) {
			later(shown, () => setBlackout(true));
			setAsleep(event.seatId);
			later(shown + BLACKOUT_MS, function () {
				setBlackout(false);
				setAsleep(null);
				rollAt.current = performance.now() + FIRST_ROLL_MS;
			});
			// A moment later the table shows the next player, so their turn can begin.
			calmAt.current = performance.now() + shown + BLACKOUT_MS + 50;
		}
	}
	function bank(event: Extract<TableEvent, { type: "taxi" }>, motion: boolean): void {
		// Heard after most turns, so it stays in the background.
		tableAudio.play("taxi", 0, TAXI_GAIN);
		flipEnds.current = 0;
		if (!motion) { return; }
		flipEnds.current = flipDuration(Object.keys(event.pints).length);
		setFlip({ seatId: event.seatId, pints: event.pints });
		later(flipEnds.current + 120, () => setFlip(null));
	}
	/** The new coasters bounce off the taken rounds to the ones below, or fly off the pub from its first round. */
	function slip({ seatId, slips }: Extract<TableEvent, { type: "slip" }>, motion: boolean): void {
		const delay = flipEnds.current;
		tableAudio.play("clink", delay + (motion ? SLIP_HIT_MS : 0));
		if (!motion) { return; }
		slipCoasters(board.current!, seatId, slips, delay);
		const gone = slips.filter(({ from }) => from === 1);
		if (!gone.length) { return; }
		setFlying(current => [...current, ...gone.map(({ pub, from }) => ({ pub, rivals: [{ seatId, round: from }], delay }))]);
		later(delay + 900, () => setFlying(current => current.filter(entry => !gone.some(({ pub }) => pub === entry.pub))));
	}
	function claim(event: Extract<TableEvent, { type: "claim" }>, motion: boolean): void {
		const delay = flipEnds.current;
		const shutter = delay + (motion && event.rivals.length ? FLY_OFF_MS : 0);
		tableAudio.play("cheer", shutter);
		tableAudio.duck(shutter + 2000);
		if (!motion) { return; }
		setFlying(current => [...current, { pub: event.pub, rivals: event.rivals, delay }]);
		later(shutter + 900, () => setFlying(current => current.filter(entry => entry.pub !== event.pub)));
	}
	function crown(event: Extract<TableEvent, { type: "crown" }>, motion: boolean): void {
		tableAudio.play("fanfare", flipEnds.current);
		tableAudio.duck(flipEnds.current + 3500);
		if (!motion) { return; }
		setCrowned(event.seatId);
		later(flipEnds.current, () => setCaps(true));
		later(flipEnds.current + 1900, () => setCaps(false));
	}
	function startTurn(event: Extract<TableEvent, { type: "turnStart" }>, motion: boolean): void {
		rollAt.current = Math.max(rollAt.current, performance.now() + FIRST_ROLL_MS);
		if (event.seatId === mySeat?.id) {
			tableAudio.play("turn", 300);
			flagTurnInBackground();
		}
		if (!motion) { return; }
		// The new player's coaster slides from their panel into the turn panel.
		const target = Array.from(controls.current?.querySelectorAll<HTMLElement>(":scope > .coaster, .turn-controls__live .turn-controls__coaster") ?? []).find(coaster => coaster.offsetWidth > 0);
		const source = table.current?.querySelector<HTMLElement>(".player-panel--active > .coaster");
		if (!target || !source) { return; }
		const from = source.getBoundingClientRect();
		const to = target.getBoundingClientRect();
		// The boxes are measured on the screen, but the coaster moves inside a table that big screens zoom.
		const zoom = zoomOf(target);
		animate(target, {
			x: [(from.left + from.width / 2 - (to.left + to.width / 2)) / zoom, 0],
			y: [(from.top + from.height / 2 - (to.top + to.height / 2)) / zoom, 0],
			scale: [from.width / to.width, 1],
			rotate: [-200, 0],
		}, { type: "spring", bounce: 0.25, duration: 0.75 });
	}
	function onEvent(event: TableEvent): void {
		const motion = !motionReduced(reduced);
		if (event.type === "rollAgain") { tableAudio.play("pour"); }
		else if (event.type === "roll") { throwRoll(event, motion, event.seatId === mySeat?.id); }
		else if (event.type === "move") { movePints(event, motion); }
		else if (event.type === "passOut") { passOut(event, motion); }
		else if (event.type === "taxi") { bank(event, motion); }
		else if (event.type === "slip") { slip(event, motion); }
		else if (event.type === "claim") { claim(event, motion); }
		else if (event.type === "crown") { crown(event, motion); }
		else if (event.type === "turnStart") { startTurn(event, motion); }
		else if (event.type === "turnEnd" && event.entry.end !== "passed-out" && event.entry.end !== "won") {
			setSpill(null);
			showOutcome(event.entry);
		}
	}
	/** Plays events in order, holding the next turn and everything after it until a showing pass-out has finished. */
	function deliver(events: readonly TableEvent[]): void {
		for (const [index, event] of events.entries()) {
			const wait = calmAt.current - performance.now();
			if (held.current.length || ((event.type === "turnStart" || event.type === "roll") && wait > 0 && !motionReduced(reduced))) {
				if (events.slice(index).some(waiting => waiting.type === "roll" && !waiting.passedOut)) { setThrowing(true); setRolling(true); }
				if (!held.current.length) {
					later(wait, function () {
						const waiting = held.current;
						held.current = [];
						latestDeliver.current(waiting);
					});
				}
				held.current.push(...events.slice(index));
				return;
			}
			onEvent(event);
		}
	}
	// A held flush runs later, so it calls the newest deliver, which sees the newest game.
	const latestDeliver = useRef(deliver);
	latestDeliver.current = deliver;
	useTableEvents(game, deliver);
	// A turn's first roll needs no decision, so the dice are thrown for the player. If the roll does not get through, it is tried again.
	const awaitsRoll = myTurn && turn.phase === "roll";
	const latestPlay = useRef(play);
	latestPlay.current = play;
	useEffect(function () {
		if (!awaitsRoll || busy) { return undefined; }
		function rollFirst(): void { latestPlay.current({ type: "roll" }); }
		const timer = window.setTimeout(rollFirst, Math.max(RETRY_MS, rollAt.current - performance.now()));
		return function () { window.clearTimeout(timer); };
	}, [awaitsRoll, busy, turn.startedAt]);
	useLayoutEffect(function () {
		if (!spill) { return undefined; }
		const animations = Array.from(board.current!.querySelectorAll<HTMLElement>(".pint--spilled")).flatMap((pint, index) => spillPint(pint, index, spill.start));
		return function () { animations.forEach(animation => animation.cancel()); };
	}, [spill]);
	useLayoutEffect(function () {
		if (!flip) { return undefined; }
		const animations = [...flipPints(board.current!, flip.seatId), ...sweepTaxi(board.current!.querySelector(".board__sweep"))];
		return function () { animations.forEach(animation => animation.cancel()); };
	}, [flip]);
	useLayoutEffect(function () {
		const latest = flying.at(-1);
		if (!latest) { return; }
		flyOffCoasters(board.current!, latest.delay);
		dropShutter(board.current!.querySelector(`.pub--${latest.pub} .pub__shutter`), latest.delay + (latest.rivals.length ? FLY_OFF_MS : 0));
	}, [flying]);
	useLayoutEffect(function () {
		if (!caps) { return undefined; }
		const animations = burstCaps(table.current!.querySelector(".caps"));
		return function () { animations.forEach(animation => animation.cancel()); };
	}, [caps]);
	// Tipsiness builds from the third roll of a turn and resets with the next turn.
	const tipsy = running ? Math.min(1, Math.max(0, (turn.rolls.length - 2) * 0.25)) : 0;
	useEffect(function () { tableAudio.muffle(tipsy); }, [tipsy]);
	useEffect(function () {
		tableAudio.setAmbience(true);
		return function () { tableAudio.setAmbience(false); tableAudio.muffle(0); };
	}, []);
	// Compile the 3D dice before the first throw, so the throw itself never waits for it.
	useEffect(function () {
		const warm = setTimeout(diceStage, 300);
		return function () { clearTimeout(warm); };
	}, []);
	useEffect(function () {
		if (turn.rolls.length < armedRolls) { setArmedRolls(turn.rolls.length); }
	}, [turn.rolls.length, armedRolls]);
	useLayoutEffect(function () {
		setHoveredChoice(null);
		setFocusedChoice(null);
		setTouchChoice(null);
	}, [turn.seatId, turn.phase, turn.rolls.length]);
	useLayoutEffect(function () {
		if (touchChoice !== null) { confirmChoice.current?.scrollIntoView({ block: "nearest", behavior: "instant" }); }
	}, [touchChoice]);
	const preview = myTurn && turn.phase === "choose" && !throwing ? touchChoice ?? focusedChoice ?? hoveredChoice : null;
	const option = preview !== null ? turn.options[preview] : undefined;
	const projected = option ? previewPints(game, option) : {};
	// The roll that ended a turn by passing out stays in view while its pints fall and while the pop-up shows.
	const lastDice = turn.dice ?? (outcome?.end === "passed-out" ? outcome.rolls.at(-1)?.dice ?? null : spill ? game.log.at(-1)?.rolls.at(-1)?.dice ?? null : null);
	const canSkip = host && running && !asleep && (!online(active) || idleSince === turn.lastActionAt);
	const recap = running ? null : nightRecap(game);
	const winner = game.winnerSeatId ? game.seats.find(seat => seat.id === game.winnerSeatId) : undefined;
	function regularCount(seat: Seat): number { return Object.values(game.pubs).filter(pub => pub.regularOf === seat.id).length; }
	/** The server's option index for a pairing's move; pairings with the same move share one option. */
	function optionIndex(move: readonly number[]): number {
		const key = [...move].sort((x, y) => x - y).join("+");
		return turn.options.findIndex(candidate => [...candidate.pubs].sort((x, y) => x - y).join("+") === key);
	}
	function choiceHandlers(index: number): ChoiceHandlers {
		return {
			onPointerEnter: function (event) { if (event.pointerType === "mouse") { setHoveredChoice(index); } },
			onPointerLeave: function (event) { if (event.pointerType === "mouse") { setHoveredChoice(null); } },
			onFocus: function (event) { if (event.currentTarget.matches(":focus-visible")) { setFocusedChoice(index); } },
			onBlur: () => setFocusedChoice(null),
			onClick: function (event) {
				if (!armed || throwing) { return; }
				const pointer = (event.nativeEvent as PointerEvent).pointerType;
				if (pointer === "touch" || pointer === "pen" || (!pointer && event.detail > 0 && matchMedia("(hover: none)").matches)) { setTouchChoice(index); }
				else { play({ type: "choose", option: index }); }
			},
		};
	}
	function play(action: { type: "roll" } | { type: "choose"; option: number } | { type: "taxi" }): void { void command({ kind: "game", action }); }

	const activeDrink = drinkOf(lookOf(active));
	const spilledDrink = spill ? drinkOf(lookOfId(spill.seatId) ?? lookOf(active)) : activeDrink;
	const bankedDrink = flip ? drinkOf(lookOfId(flip.seatId) ?? lookOf(active)) : activeDrink;
	const tableClass = `table${myTurn ? " table--my-turn" : ""}${running ? "" : " table--ended"}${tipsy ? " table--tipsy" : ""}${thrown ? " table--dice-in-flight" : ""}${blackout ? " table--blackout" : ""}`;
	return <main ref={table} className={tableClass} style={{ "--tipsy": tipsy } as React.CSSProperties}>
		{recap && (winner || recap.awards.length > 0) && <div className="match-showcase" ref={showcase}>
			{winner && <WinnerBanner name={winner.name} look={lookOf(winner)} />}
			{recap.awards.length > 0 && <NightAwards awards={recap.awards} partial={recap.partial} />}
		</div>}
		{/* The lanes' beer takes the colours of the drinker's drink: the active player's, or a passed-out player's while it spills. */}
		<section ref={board} className="board" aria-label="Kapakkakierros" style={drinkVariables(spilledDrink)}>
			{thrown && <DiceTray key={thrown.key} thrown={thrown} leaving={trayLeaving} />}
			<div className="board__light" aria-hidden="true"><div className="board__sweep" /></div>
			{/* On phones the spectators' list is below the screen, so their coasters also lie on the empty corner of the bar top. */}
			{spectators.length > 0 && <div className="board__spectators" aria-hidden="true">
				<span>{FI.table.spectators(spectators.length)}</span>
				<span className="board__spectator-pile">{spectators.slice(0, SPECTATORS_ON_BOARD).map(member => <Coaster key={member.id} look={room.lobby.looks[member.id]!} size="small" decorative />)}</span>
			</div>}
			{PUBS.map(function (pub) {
				const pubState = game.pubs[pub]!;
				const regular = pubState.regularOf ? game.seats.find(seat => seat.id === pubState.regularOf) : undefined;
				const height = ROUNDS[pub];
				const previewFrom = turn.pints[pub] ?? pubState.coasters[active.id] ?? 0;
				const previewTo = projected[pub] ?? previewFrom;
				const previewed = previewTo > previewFrom;
				const moved = confirmed && latestRoll ? roundsRisen(latestRoll, pub) : 0;
				const lit = running && turn.pints[pub] !== undefined;
				// With all pints in play, the dice can no longer reach the other open lanes.
				const outOfReach = running && !lit && !regular && Object.keys(turn.pints).length >= PINTS_PER_TURN;
				const flyingOff = flying.filter(entry => entry.pub === pub).flatMap(entry => entry.rivals);
				// Beer fills the lane up to the active pint; spilled pints keep theirs until the dice have settled.
				const beer = turn.pints[pub] ?? (spill && thrown ? spill.pints[pub] : undefined) ?? 0;
				return <div key={pub} className={`pub pub--${pub}${regular ? " pub--regular" : ""}${previewed ? " pub--preview" : ""}${lit ? " pub--lit" : ""}${outOfReach ? " pub--out-of-reach" : ""}`} style={regular ? { "--player-colour": PLAYER_COLOURS[lookOf(regular).colour] } as React.CSSProperties : undefined}>
					<header className="pub__sign"><span className="pub__number">{pub}</span><span className="pub__name">{FI.pubSigns[pub] ?? pubName(pub)}</span>
						{regular && <Coaster className="pub__pin" look={lookOf(regular)} size="small" decorative />}</header>
					<ol className="pub__rounds" aria-label={`${pub} ${pubName(pub)}, ${FI.table.rounds(height)}`}>
						<li className="pub__beer" aria-hidden="true" style={{ "--beer": beer } as React.CSSProperties} />
						{regular && <li className="pub__shutter" aria-hidden="true" />}
						{Array.from({ length: height }, (_, index) => height - index).map(function (round) {
							// A claimed pub's owner is shown on its sign and under it, so its lane stays clear.
							const coasters = regular ? [] : game.seats.filter(seat => !seat.removed && pubState.coasters[seat.id] === round);
							const pint = turn.pints[pub] === round;
							const previewStep = round > previewFrom && round <= previewTo ? round - previewFrom : 0;
							const moveSteps = pint && moved ? moved : undefined;
							const destination = turn.pints[pub];
							const landing = moved && destination !== undefined && round > destination - moved && round <= destination;
							const occupant = coasters[0];
							// Claimed pubs and the last round keep their own patterned backgrounds.
							const grime = round === height || regular ? null : grimeStyle(game.id, pub, round, height);
							const style = { ...grime, ...(occupant ? { "--occupant": PLAYER_COLOURS[lookOf(occupant).colour] } : {}) } as React.CSSProperties;
							return <li key={round} className={`pub__round${round === height ? " pub__round--last" : ""}${occupant ? " pub__round--occupied" : ""}${grime ? " pub__round--grimy" : ""}${moveSteps ? " pub__round--moved" : ""}${previewStep ? " pub__round--preview" : ""}`} data-round={round}
								style={grime || occupant ? style : undefined}>
								{landing ? <span className="pub__landing" aria-hidden="true" /> : null}
								{round === height && <span className="pub__bell" aria-hidden="true" />}
								{coasters.map((seat, index) => <Coaster key={seat.id} look={lookOf(seat)} size="small" label={seat.name} pile={[index, coasters.length]} seat={seat.id} />)}
								{flyingOff.filter(rival => rival.round === round).map(function (rival) {
									const look = lookOfId(rival.seatId);
									return look && <Coaster key={rival.seatId} className="coaster--flying" look={look} size="small" decorative />;
								})}
								{flip?.pints[pub] === round && <span className="pint pub__flip" aria-hidden="true"><DrinkGlass drink={bankedDrink} /></span>}
								{pint && <span className="pint" data-move-steps={moveSteps} role="img" aria-label={FI.lobby.drinks[activeDrink]}><DrinkGlass drink={activeDrink} /></span>}
								{previewStep > 0 && <span className="pub__preview-step" aria-hidden="true">+{previewStep}</span>}
								{previewStep > 0 && round === previewTo && <span className="pint pint--preview" aria-hidden="true"><DrinkGlass drink={activeDrink} /></span>}
								{spill?.pints[pub] === round && <><span className="pub__spill" aria-hidden="true" /><span className="pint pint--spilled" data-fall-to={pubState.coasters[spill.seatId] ?? 0} aria-hidden="true"><DrinkGlass drink={spilledDrink} /></span></>}
							</li>;
						})}
					</ol>
					{regular && <button type="button" className={`pub__regular${ownerShown === pub ? " pub__regular--open" : ""}`} aria-expanded={ownerShown === pub}
						onClick={() => setOwnerShown(ownerShown === pub ? null : pub)}><Coaster look={lookOf(regular)} size="small" label={regular.name} />
						<span className="pub__owner"><span>{FI.table.regularLabel}</span> <span className="pub__owner-name" title={regular.name}>{regular.name}</span></span></button>}
				</div>;
			})}
		</section>

		<section ref={controls} className="turn-controls" aria-live="polite" style={{ "--player-colour": PLAYER_COLOURS[lookOf(active).colour] } as React.CSSProperties}>
			{running && <Coaster key={active.id} look={lookOf(active)} size="large" decorative />}
			<div className="turn-controls__body">
				{running && <TurnSizer slipping={modeOf(game) === "blocking"} />}
				<div className="turn-controls__live">
					{running ? <div key={active.id} className="turn-controls__status turn-controls__status--turn">
						<Coaster className="turn-controls__coaster" look={lookOf(active)} decorative />
						<strong>{active.id === mySeat?.id ? FI.table.yourTurn : FI.table.turnOf(active.name)}</strong>
						{!asleep && <span className="turn-controls__phase">{FI.table[myTurn ? "myPhase" : "theirPhase"][turn.phase]}</span>}
						<span className="turn-controls__lap"><span>{FI.table.lap}</span> <b>{lap}</b></span>
					</div> : <div className="turn-controls__status"><strong>{winner ? FI.table.kingIs(winner.name) : FI.table.noKing}</strong></div>}
					{/* The primary action, whether the options or Vielä yhdet, always appears in the same place. */}
					<div className="turn-controls__actions">
						{running && !asleep && turn.phase === "choose" && <div className={`options${rolling ? " options--rolling" : ""}${throwing ? " options--throwing" : ""}${armed && !throwing ? " options--armed" : ""}`} role="group" aria-label={FI.table.chooseOption}>
							{turn.dice && pairingChoices(game, turn.dice).map(choice => <PairingBox key={choice.pairing} dice={turn.dice!} choice={choice}
								pick={function (move) {
									const index = optionIndex(move);
									return index < 0 ? null : { ...choiceHandlers(index), "data-option": index, disabled: !myTurn || busy,
										"aria-pressed": touchChoice === null ? undefined : touchChoice === index, preview: preview === index };
								}} />)}
						</div>}
						{myTurn && turn.phase === "decide" && <div className="turn-controls__decide">
							<button className="button button--primary button--large" disabled={busy} onClick={() => play({ type: "roll" })}>{FI.table.again}</button>
							<button className="button button--large button--taxi" disabled={busy} aria-describedby={taxiWouldSlip ? "taxi-slips" : undefined} onClick={() => play({ type: "taxi" })}>{FI.table.taxi}</button>
						</div>}
						{lastDice && !thrown && !(running && !asleep && turn.phase === "choose" && turn.dice) && <div className={`dice${rolling ? " dice--rolling" : ""}`} aria-label={`Nopat ${lastDice.join(", ")}`}>{lastDice.map((die, index) => <span key={index} className={`die die--${die}`}>{DIE_FACES[die]}</span>)}</div>}
						{canSkip && <button className="button button--quiet button--compact" disabled={busy} onClick={function () { askConfirmation(FI.table.skipConfirm(active.name), function () { void command({ kind: "skip-turn" }); }); }}>{FI.table.skip}</button>}
						{!running && (host ? <div className="turn-controls__decide">
							<button className="button button--primary" disabled={busy} onClick={() => void command({ kind: "rematch" })}>{FI.table.rematch}</button>
							<button className="button button--quiet" disabled={busy} onClick={() => void command({ kind: "lobby" })}>{FI.table.lobby}</button>
						</div> : <span>{FI.table.waitingHost}</span>)}
					</div>
					{/* A tapped option's confirm button takes the result line's place, so the panel needs no extra row for it. */}
					{touchChoice !== null && option ? <button ref={confirmChoice} type="button" className="button button--primary options__confirm"
						disabled={!armed || throwing || busy} onClick={() => play({ type: "choose", option: touchChoice })}>
						{FI.table.confirmPairing}
					</button> : taxiWouldSlip ? <p id="taxi-slips" className="turn-controls__result turn-controls__result--slip" role="status">{FI.table.taxiSlips}</p>
						: result && <p className="turn-controls__result">{result}</p>}
				</div>
			</div>
		</section>

		<aside className="players">
			{game.seats.map(seat => <div key={seat.id} className={`player-panel${seat.id === active.id && running ? " player-panel--active" : ""}${seat.removed ? " player-panel--removed" : ""}${seat.id === game.winnerSeatId ? " player-panel--winner" : ""}${seat.id === crowned && !running ? " player-panel--spotlight" : ""}`} style={{ "--player-colour": PLAYER_COLOURS[lookOf(seat).colour] } as React.CSSProperties}>
				{seat.id === active.id && running && <span className="player-panel__turn">{FI.table.inTurn}</span>}
				<Coaster look={lookOf(seat)} />
				<span className="player-panel__text"><strong>{seat.name}</strong><small>{FI.table.regulars(regularCount(seat))}{!online(seat) && !seat.removed ? ` · ${FI.table.offline}` : ""}</small></span>
				{host && running && !seat.removed && !online(seat) && <button className="button button--danger button--compact" disabled={busy} onClick={function () { askConfirmation(FI.table.removeConfirm(seat.name), function () { void command({ kind: "remove", seatId: seat.id }); }); }}>{FI.table.remove}</button>}
			</div>)}
			{spectators.length > 0 && <section className="spectators" aria-labelledby="spectators-title">
				<h2 id="spectators-title">{FI.table.spectators(spectators.length)}</h2>
				<ul>{spectators.map(member => <li key={member.id}><Coaster look={room.lobby.looks[member.id]!} size="small" decorative /><span>{member.name}{member.id === room.me ? FI.table.self : ""}</span></li>)}</ul>
			</section>}
			<section className="log"><h2>{FI.table.log}</h2><ol>{log.slice(-8).reverse().map((entry, index) => <li key={log.length - index}><LogLine entry={entry} /></li>)}</ol></section>
		</aside>
		{recap && <NightRecap game={game} lookOf={lookOf} recap={recap} />}

		<Guides host={table} option={touchChoice === null ? preview : null} pubs={option?.pubs ?? []} />
		{caps && <div className="caps" aria-hidden="true">{Array.from({ length: 20 }, (_, index) => <span key={index} className={`cap cap--${index % 4}`} />)}</div>}
		{tutorial && running && mySeat && <Tutorial lessons={LESSONS} context={{ match: game, seat: mySeat, mine: myTurn && !throwing, calm: !asleep }} moment={myTurn ? `${game.log.length}-${turn.phase}-${turn.rolls.length}` : ""} matchId={game.id} stop={stopTutorial} />}
		{outcome && <Outcome entry={outcome} mine={outcome.seatId === mySeat?.id} look={lookOfId(outcome.seatId)} />}
		<TurnCall mine={myTurn} ring={function (reminder) { if (reminder) { tableAudio.play("turn"); } }} />
	</main>;
}

const OPTIONS_ARM_MS = 350;
/** How many spectators' coasters fit the corner of a phone's board; the number beside them counts everyone. */
const SPECTATORS_ON_BOARD = 5;
/** How long a new turn is shown before its first dice are thrown, and how soon a roll that failed is tried again. */
const FIRST_ROLL_MS = 1400;
const RETRY_MS = 800;
/** How long the passing-out blackout lasts; with the spill before it, the whole moment stays under three seconds after the dice. */
const BLACKOUT_MS = 2300;

/** A number fixed by the turn's seat and dice, so every player sees the same wording and it never changes. */
function logVariant(entry: TurnLogEntry): number {
	let hash = 7;
	for (const char of entry.seatId + entry.rolls.map(roll => roll.dice.join("")).join("")) { hash = (hash * 31 + char.charCodeAt(0)) % 1000003; }
	return hash;
}

type ChoiceHandlers = Pick<React.ButtonHTMLAttributes<HTMLButtonElement>, "onPointerEnter" | "onPointerLeave" | "onFocus" | "onBlur" | "onClick">;
type PickProps = ChoiceHandlers & { "data-option": number; "disabled": boolean; "aria-pressed": boolean | undefined; preview: boolean };

function PairContent({ pair, block }: { pair: OptionPair; block: PairBlock | null }): ReactElement {
	return <>
		{pair.dice.map((die, dieIndex) => <span key={dieIndex} className={`die die--${die}`} data-die-index={pair.indices[dieIndex]} aria-hidden="true">{DIE_FACES[die]}</span>)}
		<span className="option__sum">{pair.sum}</span>
		{pair.used ? <span className="option__pub">{pubName(pair.sum)}</span> : block && <span className="option__pub option__reason">{FI.table.pairBlocks[block]}</span>}
	</>;
}

/** One of the roll's three pairings, always shown in its place: a mat to choose, a mat with a pick per sum when only one of them fits,
 * or a greyed mat that says why neither sum can be played. */
function PairingBox({ dice, choice, pick }: { dice: readonly number[]; choice: PairingChoice; pick: (move: readonly number[]) => PickProps | null }): ReactElement {
	const names = (pubs: readonly number[]): string => [...new Set(pubs)].map(pubName).join(", ");
	if (choice.moves.length === 2) {
		const pairs = optionPairs(dice, { pairing: choice.pairing, pubs: [...choice.sums] });
		return <div className="option option--split" role="group" aria-label={FI.table.eitherSum(choice.sums)}>
			{choice.moves.map(function (move, index) {
				const props = pick(move);
				const { preview, ...rest } = props ?? { preview: false, disabled: true };
				return <Fragment key={index}>
					{index > 0 && <span className="option__or" aria-hidden="true">{FI.table.or}</span>}
					<button type="button" className={`option__pair option__pick${preview ? " option--preview" : ""}`} {...rest}
						aria-label={`${FI.table.option(move)}: ${names(move)}`}><PairContent pair={pairs[index]!} block={null} /></button>
				</Fragment>;
			})}
		</div>;
	}
	const move = choice.moves[0];
	const pairs = optionPairs(dice, { pairing: choice.pairing, pubs: move ?? [] });
	const props = move ? pick(move) : null;
	const content = pairs.map((pair, index) => <span key={index} className={`option__pair${pair.used ? "" : " option__pair--unused"}`}><PairContent pair={pair} block={choice.blocks[index]!} /></span>);
	if (!move || !props) {
		const reasons = [...new Set(choice.blocks.filter(block => block !== null))].map(block => FI.table.pairBlocks[block]);
		return <button type="button" className="button option option--blocked" disabled aria-label={FI.table.blockedPairing(choice.sums, reasons)}>{content}</button>;
	}
	const { preview, ...rest } = props;
	return <button type="button" className={`button option${preview ? " option--preview" : ""}`} {...rest} aria-label={`${FI.table.option(move)}: ${names(move)}`}>{content}</button>;
}

/** An invisible copy of the turn panel's tallest state: three pairings that each offer two picks, labelled with the longest texts.
 * On a touch screen the result line's place is sized for the confirm button that replaces it when an option is tapped.
 * It shares the live content's grid cell, so the panel, and with it the board, keeps one height through the turn. */
function TurnSizer({ slipping }: { slipping: boolean }): ReactElement {
	const labels = [pubName(4), FI.table.pairBlocks["no-pint"]];
	return <div className="turn-controls__sizer" aria-hidden="true" inert>
		<div className="turn-controls__sizer-status turn-controls__status--turn"><strong>{FI.table.yourTurn}</strong><span className="turn-controls__phase">{FI.table.theirPhase.choose}</span></div>
		<div className="options">{[0, 1, 2].map(index => <span key={index} className="option option--split">
			{labels.map((label, pick) => <Fragment key={label}>
				{pick > 0 && <span className="option__or">{FI.table.or}</span>}
				<span className="option__pair option__pick"><span className="die die--6" /><span className="die die--6" /><span className="option__sum">12</span><span className="option__pub">{label}</span></span>
			</Fragment>)}
		</span>)}</div>
		{/* In Varattu pöytä the result line may tell in a longer, bolder text what a taxi would do. */}
		<p className={`turn-controls__sizer-result${slipping ? " turn-controls__sizer-result--slip" : ""}`}>{slipping ? FI.table.taxiSlips : FI.table.theirPhase.choose}</p>
		<span className="button button--primary turn-controls__sizer-confirm">{FI.table.confirmPairing}</span>
	</div>;
}

function WinnerBanner({ name, look }: { name: string; look: PlayerLook }): ReactElement {
	const character = GENTLEMEN[look.gentleman] ?? GENTLEMEN[0];
	return <section className="outcome--king" aria-labelledby="winner-name">
		<CoasterImage className="outcome__portrait" coasterId={look.coasterId} fallback={asset(`coasters/portraits/${character}.jpg`)} alt="" width="480" height="672" />
		<div className="outcome__winner" role="status">
			<img className="outcome__crown" src={asset("art/outcome-king.svg")} alt="" width="48" height="40" />
			<p>{FI.table.king}</p>
			<h2 id="winner-name">{name}</h2>
		</div>
	</section>;
}

function NightAwards({ awards, partial }: { awards: readonly RecapAward[]; partial: boolean }): ReactElement {
	return <section className="night-awards" aria-labelledby="night-awards-title">
		<h2 id="night-awards-title">{FI.table.awardsHeading}</h2>
		{partial && <p className="recap__note">{FI.table.recapPartial}</p>}
		<ul className="night-awards__cards">{awards.map(function (award) {
			const copy = FI.table.awards[award.title];
			const result = "durationMs" in award ? FI.table.awardDuration(award.durationMs) : award.count;
			return <li key={award.title} className="night-awards__card">
				<h3>{copy.title}</h3>
				<p className="night-awards__recipients">{award.recipients.map(row => row.name).join(" · ")}</p>
				<p className="night-awards__reason"><span>{copy.reason}</span><strong>{result}</strong></p>
			</li>;
		})}</ul>
	</section>;
}

/** "Illan tilastot": every seat's night in figures. */
function NightRecap({ game, lookOf, recap }: { game: Match; lookOf: (seat: Seat) => PlayerLook; recap: Recap }): ReactElement {
	return <section className="recap" aria-labelledby="recap-title">
		<h2 id="recap-title">{FI.table.recap}</h2>
		<p className="recap__mode">{FI.table.recapMode(FI.modes.names[modeOf(game)])}</p>
		{recap.partial && <p className="recap__note">{FI.table.recapPartial}</p>}
		<ol className="recap__rows">{recap.rows.map(function (row) {
			const seat = game.seats.find(candidate => candidate.id === row.seatId)!;
			return <li key={row.seatId} className={`recap__row${row.removed ? " recap__row--removed" : ""}`}>
				<Coaster look={lookOf(seat)} size="small" decorative />
				<strong className="recap__name">{row.name}</strong>
				<dl className="recap__figures">
					<div><dt>{FI.table.recapRegulars}</dt><dd>{row.regulars}</dd></div>
					<div><dt>{FI.table.recapPassOuts}</dt><dd>{row.passOuts}</dd></div>
					<div><dt>{FI.table.recapBanked}</dt><dd>{row.banked}</dd></div>
					<div><dt>{FI.table.recapMostRolls}</dt><dd>{row.mostRolls}</dd></div>
				</dl>
			</li>;
		})}</ol>
	</section>;
}

function LogLine({ entry }: { entry: TurnLogEntry }): ReactElement {
	const verb = { "taxi": FI.table.logTaxi, "passed-out": FI.table.logPassedOut, "skipped": FI.table.logSkipped, "won": FI.table.logWon, "removed": FI.table.logRemoved }[entry.end];
	const advanced = [...new Set(entry.rolls.flatMap(roll => roll.chosen ?? []))].map(pubName);
	const claimed = entry.claimed.length ? ` — ${FI.table.logClaimed(entry.claimed.map(pubName))}` : "";
	const slipped = entry.slipped && ` — ${slippedText(entry.slipped)}`;
	if (entry.end === "taxi" && advanced.length) { return <><strong>{entry.name}</strong> {FI.table.logDrank(advanced, logVariant(entry))}{claimed}{slipped}</>; }
	return <><strong>{entry.name}</strong> {verb}{claimed}{advanced.length > 0 && <small> ({advanced.join(", ")})</small>}{slipped}</>;
}

function Outcome({ entry, mine, look }: { entry: TurnLogEntry; mine: boolean; look: PlayerLook | null }): ReactElement | null {
	if (entry.end === "passed-out") {
		const dice = entry.rolls.at(-1)?.dice ?? [];
		return <div className="outcome outcome--passed-out" role="status">{look && <Coaster look={look} size="large" decorative />}<span className="outcome__title">{mine ? FI.table.passedOut : FI.table.passedOutOther(entry.name)}</span><span>{FI.flavour[entry.flavour ?? 0]}</span><span className="dice dice--small">{dice.map((die, index) => <span key={index} className={`die die--${die}`}>{DIE_FACES[die]}</span>)}</span></div>;
	}
	if (entry.end === "taxi") {
		return <div className={`outcome ${entry.claimed.length ? "outcome--regular" : "outcome--taxi"}`} role="status"><span className="outcome__title">{mine ? FI.table.taxi : FI.table.taxiOther(entry.name)}</span>{entry.claimed.map(pub => <span key={pub}>{FI.table.newRegular(pubName(pub))}</span>)}{entry.slipped && <span className="outcome__slipped">{slippedText(entry.slipped)}</span>}</div>;
	}
	if (entry.end === "skipped") { return <div className="outcome outcome--skipped" role="status"><span>{FI.table.skipped(entry.name)}</span></div>; }
	return null;
}
