// The expedition as everyone sees it: the trail, the torches, the turn and the prospectors' hauls.
import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { SKIP_AFTER_MS } from "@takahuone/kit/protocol";
import { Spectators, spectatorsOf, TurnCall, Tutorial, type TableProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView, PlayerLook } from "../protocol";
import { landings } from "../rules/forecast";
import { weightOf, type GameAction } from "../rules/index";
import type { PublicMatch, PublicSeat } from "../rules/view";
import { caughtLately, describe, journalLine, saying } from "./describe";
import { GearIcons } from "./Gear";
import { LESSONS } from "./lessons";
import { LoadPanel } from "./LoadPanel";
import { Nugget } from "./Nugget";
import { BURN_MS, usePlayback, type Stage } from "./playback";
import { colourOf, Prospector } from "./Prospector";
import { ExpeditionResults, FinalStandings } from "./Results";
import { FI } from "./strings.fi";
import { play } from "./sound";
import { Trail } from "./Trail";
import { TurnPanel } from "./TurnPanel";

const JOURNAL_LINES = 40;

/** With a third of the torches left the gauge starts to worry, and with this few it is an emergency. */
const DIRE_TORCHES = 5;
/** The torches left. `doomed` of them burn at the start of the viewer's next turn, and those in `dying` go out now, one by one. */
function TorchGauge({ left, full, doomed, burn, dying }: { left: number; full: number; doomed: number; dying: Stage["burn"]; burn: { number: number; burnt: number } | undefined }): ReactElement {
	const alarm = left <= DIRE_TORCHES ? " torches--dire" : left <= full / 3 ? " torches--low" : "";
	const lit = left + (dying?.burnt ?? 0);
	return <div className={`torches${alarm}${dying ? " torches--burning" : ""}`} role="meter" aria-label={FI.table.torches} aria-valuemin={0} aria-valuemax={full} aria-valuenow={left} aria-valuetext={FI.table.torchesLeft(left)} title={FI.table.torchesLeft(left)}>
		<span className="torches__flames" aria-hidden="true">{Array.from({ length: full }, (_, index) => <i key={index} className={`torches__flame${index >= lit ? " torches__flame--out" : index >= left ? " torches__flame--dying" : index >= left - doomed ? " torches__flame--doomed" : ""}`} style={index >= left && index < lit ? { animationDelay: `${(lit - 1 - index) * BURN_MS}ms` } : undefined} />)}</span>
		{burn && burn.burnt > 0 && <b key={burn.number} className="torches__burn" aria-hidden="true">−{burn.burnt}</b>}
		<strong className="torches__count" aria-hidden="true">{left}</strong>
	</div>;
}

/** The latest thing that happened, with the prospector's comment when they have one. */
function Caption({ match, nameOf }: { match: PublicMatch; nameOf: (seatId: string) => string }): ReactElement {
	const event = match.log.findLast(candidate => describe(candidate, nameOf) !== null);
	const quote = event && saying(event, match.trail.length);
	return <p className="caption" role="status">{event && <span>{describe(event, nameOf)}</span>} {quote && <q className="caption__quote">{quote}</q>}</p>;
}

interface PlayerProps { seat: PublicSeat; /** The torches their load burns each turn. */ burns: number; look: PlayerLook; active: boolean; mine: boolean; online: boolean; winner: boolean; /** Whether the wolves caught them on the expedition that just ended. */ caught: boolean; ended: boolean; remove?: () => void; busy: boolean }
function PlayerCard({ seat, burns, look, active, mine, online, winner, caught, ended, remove, busy }: PlayerProps): ReactElement {
	const where = seat.removed ? FI.table.removed : ended ? "" : caught ? FI.table.caught : seat.back ? FI.table.safe : seat.place === null ? FI.table.inCabin : seat.turned ? FI.table.homeward : FI.table.outward;
	return <li className={`digger${active ? " digger--active" : ""}${seat.removed ? " digger--removed" : ""}${winner ? " digger--winner" : ""}${mine ? " digger--mine" : ""}`} style={{ "--player-colour": colourOf(look) } as CSSProperties}>
		<Prospector look={look} caught={caught && !ended && !seat.removed} />
		<div className="digger__text"><strong className="digger__name">{seat.name}</strong><small>{[where, !online && !seat.removed && FI.table.offline].filter(Boolean).join(" · ")}</small></div>
		<strong className="digger__score">{FI.table.score(seat.score)}</strong>
		{!seat.removed && !ended && <div className="digger__haul">
			{seat.load.length > 0 && <span className="digger__load" role="img" aria-label={`${FI.table.carries(seat.load.length)}: ${seat.load.map(FI.piece).join(", ")}`}>{seat.load.map((piece, index) => <Nugget key={index} levels={piece} />)}</span>}
			{burns > 0 && <small>{FI.table.burns(burns)}</small>}
			{seat.safe.length > 0 ? <small className="digger__safe">{FI.table.safeGold(seat.safe.length)}</small> : seat.load.length === 0 && !seat.back && <small>{FI.table.carries(0)}</small>}
		</div>}
		{remove && <button type="button" className="button button--danger button--compact" disabled={busy} onClick={remove}>{FI.table.remove(seat.name)}</button>}
	</li>;
}

export function Table({ room, command, busy, reduced, serverOffset, askConfirmation, tutorial, stopTutorial }: TableProps<PublicMatch, LobbyView, GameAction, LobbyChoice>): ReactElement {
	const latest = room.match!;
	const mySeat = latest.seats.find(seat => seat.personId === room.me && !seat.removed);
	const { shown, stage, closeResults } = usePlayback(latest, reduced, mySeat?.id);
	const running = shown.endReason === null;
	const host = room.hostId === room.me;
	const active = shown.seats.find(seat => seat.id === shown.turn.seatId)!;
	const myTurn = running && active.id === mySeat?.id;
	const caughtUp = shown === latest;
	// The turn whose player has been idle long enough to skip; one timer per turn instead of a ticking clock.
	const { lastActionAt } = latest.turn;
	const [idleSince, setIdleSince] = useState<number | null>(null);
	const camp = useRef<HTMLDivElement>(null);
	// The page may still be scrolled to the lobby's ready button.
	useEffect(function () { if (window.scrollY > 0) { camp.current!.scrollIntoView({ block: "start" }); } }, [latest.id]);
	useEffect(function () {
		const timer = window.setTimeout(() => setIdleSince(lastActionAt), Math.max(0, lastActionAt + SKIP_AFTER_MS - (Date.now() + serverOffset)) + 50);
		return function () { clearTimeout(timer); };
	}, [lastActionAt, serverOffset]);
	function online(seat: PublicSeat): boolean { return room.members.find(member => member.id === seat.personId)?.online ?? false; }
	const canSkip = host && room.running && caughtUp && (!online(active) || idleSince === lastActionAt);
	function lookOf(seat: PublicSeat): PlayerLook { return room.lobby.looks[seat.personId] ?? { colour: Number(seat.id.slice(1)), character: Number(seat.id.slice(1)) }; }
	function nameOf(seatId: string): string { return shown.seats.find(seat => seat.id === seatId)?.name ?? ""; }
	function act(action: GameAction): void { void command({ kind: "game", action }); }
	const choosing = myTurn && caughtUp && shown.turn.phase === "roll";
	const reach = new Set(choosing ? [...(active.turned ? [] : landings(shown, active, false)), ...(active.place === null ? [] : landings(shown, active, true))] : []);
	// Players follow their own load, and spectators the load of the player in turn.
	const carrier = mySeat ? shown.seats.find(seat => seat.id === mySeat.id) : active;
	const results = stage.results === null || !running ? undefined : latest.results.find(result => result.expedition === stage.results);
	const caughtSeats = caughtLately(shown.log);
	const caught = stage.wolves && FI.names(stage.wolves.seatIds.map(nameOf));
	const wolves = stage.wolves && caught && <div className="wolves" role="alert"><strong className="wolves__title">{FI.wolves.title}</strong><span>{stage.wolves.seatIds.length > 1 ? FI.wolves.bodyMany(caught) : FI.wolves.body(caught)}</span></div>;
	const journal = shown.log.flatMap(function (event) { const line = journalLine(event, nameOf); return line ? [{ number: event.number, line }] : []; }).slice(-JOURNAL_LINES).reverse();

	return <main ref={camp} className={`camp${myTurn ? " camp--my-turn" : ""}${running ? "" : " camp--ended"}${shown.lastTurn ? " camp--last-turn" : ""}`} style={{ "--dark": running ? 1 - shown.torches / shown.fullTorches : 0 } as CSSProperties}>
		<div className="camp__night" aria-hidden="true"><i /><i /><i /><i /><i /></div>
		{running && <div className="camp__status"><strong className="camp__expedition">{FI.table.expedition(shown.expedition, shown.expeditions)}</strong>{shown.gear > 0 && <GearIcons steps={shown.gear} />}<TorchGauge left={shown.torches} full={shown.fullTorches} doomed={weightOf(carrier?.load.length ?? 0, shown.pocket)} dying={stage.burn} burn={shown.log.findLast(event => event.type === "turn")} /></div>}
		<div className="camp__trail">
			{!running && <FinalStandings match={shown} lookOf={lookOf} host={host} busy={busy} rematch={() => void command({ kind: "rematch" })} lobby={() => void command({ kind: "lobby" })} />}
			{running && <div className="camp__view">
				<Trail match={shown} walker={stage.walker} burn={stage.burn} wolves={stage.wolves} lookOf={lookOf} mySeatId={mySeat?.id} reduced={reduced} reach={reach} />
				{tutorial && mySeat && carrier && <Tutorial lessons={LESSONS} context={{ match: shown, seat: carrier, mine: myTurn && caughtUp }} moment={myTurn && caughtUp ? `${shown.turn.phase}-${shown.log.at(-1)?.number ?? 0}` : ""} matchId={shown.id} stop={stopTutorial} />}
				{wolves}
			</div>}
			{!running && wolves}
			{running && <Caption match={shown} nameOf={nameOf} />}
		</div>
		{running && <div className="camp__turn"><TurnPanel match={shown} active={active} mine={myTurn} watching={!mySeat} busy={busy || !caughtUp} roll={stage.roll} act={act}>
			{canSkip && <button type="button" className="button button--quiet button--compact" disabled={busy} onClick={function () { askConfirmation(FI.table.skipConfirm(active.name), function () { void command({ kind: "skip-turn" }); }); }}>{FI.table.skip}</button>}
		</TurnPanel></div>}
		<div className="camp__people">
			{running && shown.turn.phase !== "bury" && carrier && !carrier.back && <LoadPanel match={shown} seat={carrier} mine={carrier.id === mySeat?.id} />}
			{/* The final standings have everyone's points, unless the match was cut short. */}
			{shown.ranking.length === 0 && <ul className="diggers" aria-label={FI.table.players}>{shown.seats.map(seat => <PlayerCard key={seat.id} seat={seat} burns={weightOf(seat.load.length, shown.pocket)} look={lookOf(seat)} active={running && seat.id === active.id} mine={seat.id === mySeat?.id} online={online(seat)} winner={shown.winnerSeatIds.includes(seat.id)} caught={caughtSeats.has(seat.id)} ended={!running} busy={busy}
				remove={host && room.running && !seat.removed && !online(seat) ? function () { askConfirmation(FI.table.removeConfirm(seat.name), function () { void command({ kind: "remove", seatId: seat.id }); }); } : undefined} />)}</ul>}
			<Spectators members={spectatorsOf(room, shown.seats)} me={room.me} badge={member => <Prospector look={room.lobby.looks[member.id]!} size="small" />} />
			<details className="journal"><summary>{FI.table.journal}</summary><ol className="journal__lines">{journal.map(entry => <li key={entry.number}>{entry.line}</li>)}</ol></details>
		</div>
		<TurnCall mine={myTurn} ready={caughtUp} ring={function (reminder) { if (reminder) { play("turn"); } }} />
		{results && <ExpeditionResults result={results} seats={latest.seats} lookOf={lookOf} close={closeResults} />}
	</main>;
}
