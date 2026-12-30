// The sauna as one person sees it: the stove with its pile, the other bathers, the challenges and the viewer's own cards.
import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { SKIP_AFTER_MS } from "@takahuone/kit/protocol";
import { Spectators, spectatorsOf, TurnCall, Tutorial, type TableProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView, PlayerLook } from "../protocol";
import { canChallenge, type GameAction } from "../rules/index";
import type { MatchView, PublicSeat } from "../rules/view";
import { asset } from "./assets";
import { Bather, colourOf } from "./Bather";
import { CardBack, CardFace, SuitIcon } from "./CardFace";
import { describe, openReveal, soundOf, type Reveal } from "./describe";
import { HandPanel } from "./HandPanel";
import { LESSONS } from "./lessons";
import { play } from "./sound";
import { Standings } from "./Standings";
import { FI } from "./strings.fi";

const JOURNAL_LINES = 40;
/** How long a challenged card stays in sight at least, also when the next pile has begun. */
const REVEAL_MS = 5000;
/** The latest claims shown under the top one. */
const EARLIER = 6;

/** The time left until `at` on the server's clock, in milliseconds, updated a few times a second while there is any. */
function useTimeLeft(at: number, serverOffset: number): number {
	const left = at - (Date.now() + serverOffset);
	const [, tick] = useState(0);
	useEffect(function () {
		if (at - (Date.now() + serverOffset) <= 0) { return undefined; }
		const timer = window.setInterval(function () {
			tick(count => count + 1);
			if (at - (Date.now() + serverOffset) <= 0) { clearInterval(timer); }
		}, 100);
		return function () { clearInterval(timer); };
	}, [at, serverOffset]);
	return Math.max(0, left);
}

interface PlayerProps { seat: PublicSeat; look: PlayerLook; status: string; active: boolean; mine: boolean; winner: boolean; busy: boolean; remove?: () => void }
function PlayerCard({ seat, look, status, active, mine, winner, busy, remove }: PlayerProps): ReactElement {
	return <li className={`player${active ? " player--active" : ""}${mine ? " player--mine" : ""}${winner ? " player--winner" : ""}${seat.removed ? " player--removed" : ""}`} style={{ "--player-colour": colourOf(look) } as CSSProperties}>
		<Bather look={look} />
		<div className="player__text"><strong className="player__name">{seat.name}</strong><small>{status}</small></div>
		{!seat.removed && <div className="player__facts">
			<span className="player__fact" role="img" aria-label={FI.table.handCount(seat.cards)} title={FI.table.handCount(seat.cards)}><img src={asset("art/back.webp")} alt="" />{seat.cards}</span>
			{seat.trophies > 0 && <span className="player__fact" role="img" aria-label={FI.table.trophyCount(seat.trophies)} title={FI.table.trophyCount(seat.trophies)}>{Array.from({ length: seat.trophies }, (_, index) => <img key={index} src={asset("art/trophy.webp")} alt="" />)}</span>}
			<span className="player__score" title={FI.table.wonCount(seat.won)}>{FI.table.score(seat.score)}</span>
		</div>}
		{remove && <button type="button" className="button button--danger button--compact player__remove" disabled={busy} onClick={remove}>{FI.table.remove(seat.name)}</button>}
	</li>;
}

/** Turns the challenged card over: first the card, then who was right. With reduced motion everything is there at once. */
function RevealPanel({ event, nameOf }: { event: Reveal; nameOf: (seatId: string) => string }): ReactElement {
	const caught = event.winnerId === event.seatId;
	const loserId = caught ? event.targetId : event.seatId;
	return <section className={`reveal reveal--${caught ? "caught" : "honest"}`} role="status" key={event.number}>
		<div className="reveal__flip"><CardBack /><CardFace card={event.card} /><span className="reveal__steam" aria-hidden="true"><i /><i /><i /><i /><i /></span></div>
		<div className="reveal__text">
			<strong className="reveal__title">{FI.reveal.title(nameOf(event.seatId), event.trait)}</strong>
			<span className="reveal__was">{FI.reveal.was(FI.card(event.card), FI.claim(event.claim))}</span>
			<strong className="reveal__verdict">{caught ? FI.reveal.caught(nameOf(event.targetId)) : FI.reveal.honest(nameOf(event.targetId), event.trait)}</strong>
			<span className="reveal__result">{FI.reveal.result(nameOf(event.winnerId), event.cards, nameOf(loserId), event.drew)}</span>
		</div>
	</section>;
}

/** The face-down pile on the stove, with its latest claim in letters that can be read across the room. */
function Pile({ match, nameOf }: { match: MatchView; nameOf: (seatId: string) => string }): ReactElement {
	const top = match.pile.at(-1);
	const earlier = match.pile.slice(0, -1).slice(-EARLIER).reverse();
	return <div className="stove">
		<div className="stove__picture">
			<img className="stove__art" src={asset("art/stove.webp")} alt="" />
			{top && <div className="stove__pile" key={match.pile.length}>{match.pile.slice(-3).map((_, index) => <CardBack key={index} />)}</div>}
			{top && <div className="stove__steam" aria-hidden="true"><i /><i /><i /></div>}
		</div>
		{top ? <div className="stove__claim" role="status">
			<span>{FI.table.claims(nameOf(top.seatId))}</span>
			<strong className={`stove__words stove__words--${top.claim.suit}`}><SuitIcon suit={top.claim.suit} />{FI.claim(top.claim)}</strong>
			{match.lastCard && <strong className="stove__last">{FI.table.lastCard}</strong>}
			<small>{FI.table.pileCount(match.pile.length)}{match.settled ? ` · ${FI.table.settled}` : ""}</small>
			{earlier.length > 0 && <ol className="stove__earlier" aria-label={FI.table.earlier}>{earlier.map((played, index) => <li key={match.pile.length - index}><SuitIcon suit={played.claim.suit} />{played.claim.rank}</li>)}</ol>}
		</div> : <div className="stove__claim"><strong className="stove__words">{FI.table.emptyPile}</strong><small>{FI.table.emptyHint}</small></div>}
	</div>;
}

export function Table({ room, command, busy, serverOffset, askConfirmation, tutorial, stopTutorial }: TableProps<MatchView, LobbyView, GameAction, LobbyChoice>): ReactElement {
	const match = room.match!;
	const running = match.endReason === null;
	const me = match.seats.find(seat => seat.personId === room.me && !seat.removed);
	const host = room.hostId === room.me;
	const waiting = match.lastCard?.waiting ?? [];
	const askedMe = me !== undefined && waiting.includes(me.id);
	const myTurn = running && me !== undefined && !match.lastCard && match.turn.seatId === me.id;
	const active = match.seats.find(seat => seat.id === (waiting[0] ?? match.turn.seatId))!;
	const left = useTimeLeft(running ? match.turn.openAt : 0, serverOffset);
	const open = left === 0;
	const mayDoubt = me !== undefined && canChallenge(match, me.id) && (!match.lastCard || askedMe);
	const lastNumber = match.log.at(-1)?.number ?? 0;
	const table = useRef<HTMLElement>(null);
	// The page may still be scrolled to the lobby's ready button.
	useEffect(function () { if (window.scrollY > 0) { table.current!.scrollIntoView({ block: "start" }); } }, [match.id]);

	const heard = useRef(lastNumber);
	useEffect(function () {
		const fresh = match.log.filter(event => event.number > heard.current).map(soundOf).filter(sound => sound !== null);
		heard.current = lastNumber;
		fresh.slice(-2).forEach((sound, index) => window.setTimeout(() => play(sound), index * 1600));
	}, [lastNumber, match.log]);

	// A challenged card is in sight for a moment even if the loser starts the next pile at once.
	const shown = openReveal(match.log);
	const [held, setHeld] = useState<Reveal | null>(null);
	useEffect(function () {
		if (!shown) { return undefined; }
		setHeld(shown);
		return undefined;
	}, [shown?.number]);
	useEffect(function () {
		if (!held) { return undefined; }
		const timer = window.setTimeout(() => setHeld(null), REVEAL_MS);
		return function () { clearTimeout(timer); };
	}, [held]);
	const reveal = shown ?? held;

	// Several people answer a last card at the same time, and only the first answer fits the state it was made in. The others are sent again by themselves.
	const asked = match.log.findLast(event => event.type === "play")?.number ?? 0;
	const [letBe, setLetBe] = useState<number | null>(null);
	const sentAt = useRef(-1);
	useEffect(function () {
		if (letBe !== asked || !askedMe || busy || sentAt.current === room.revision) { return; }
		sentAt.current = room.revision;
		void command({ kind: "game", action: { type: "accept" } });
	}, [letBe, asked, askedMe, busy, room.revision, command]);

	// The turn whose player has been idle long enough to skip; one timer per turn instead of a ticking clock.
	const { lastActionAt } = match.turn;
	const [idleSince, setIdleSince] = useState<number | null>(null);
	useEffect(function () {
		const timer = window.setTimeout(() => setIdleSince(lastActionAt), Math.max(0, lastActionAt + SKIP_AFTER_MS - (Date.now() + serverOffset)) + 50);
		return function () { clearTimeout(timer); };
	}, [lastActionAt, serverOffset]);
	function online(seat: PublicSeat): boolean { return room.members.find(member => member.id === seat.personId)?.online ?? false; }
	const canSkip = host && room.running && open && active.id !== me?.id && (!online(active) || idleSince === lastActionAt);
	function lookOf(seat: PublicSeat): PlayerLook { return room.lobby.looks[seat.personId] ?? { colour: Number(seat.id.slice(1)), character: Number(seat.id.slice(1)) }; }
	function nameOf(seatId: string): string { return match.seats.find(seat => seat.id === seatId)?.name ?? ""; }
	function act(action: GameAction): void { void command({ kind: "game", action }); }
	function statusOf(seat: PublicSeat): string {
		if (seat.removed) { return FI.table.removed; }
		if (running && !online(seat)) { return FI.table.offline; }
		if (!running) { return FI.table.wonCount(seat.won); }
		if (match.lastCard) { return waiting.includes(seat.id) ? FI.table.thinking : seat.id === match.pile.at(-1)?.seatId ? FI.table.lastCard : FI.table.answered; }
		return seat.id === match.turn.seatId ? FI.table.thinking : FI.table.wonCount(seat.won);
	}
	const title = !running ? "" : askedMe ? FI.table.lastQuestion(nameOf(match.pile.at(-1)!.seatId)) : match.lastCard ? FI.table.waitsFor(waiting.map(nameOf)) : myTurn ? FI.table.yourTurn : FI.table.turnOf(active.name);

	return <main ref={table} className={`bath${myTurn || askedMe ? " bath--mine" : ""}${running ? "" : " bath--ended"}`}>
		{running && <div className="bath__status">
			<div className="logs" role="meter" aria-label={FI.table.logs} aria-valuemin={0} aria-valuemax={match.fullDeck} aria-valuenow={match.deck} aria-valuetext={FI.table.logsLeft(match.deck)} title={FI.table.logsHint}>
				<img src={asset("art/log.webp")} alt="" /><span className="logs__bar"><i style={{ width: `${100 * match.deck / match.fullDeck}%` }} /></span><strong>{match.deck}</strong>
			</div>
			<span className="prizes" role="img" aria-label={FI.table.trophiesLeft(match.trophiesLeft)} title={FI.table.trophiesLeft(match.trophiesLeft)}>{Array.from({ length: match.trophiesLeft }, (_, index) => <img key={index} src={asset("art/trophy.webp")} alt="" />)}</span>
		</div>}
		<ul className="bath__players" aria-label={FI.table.players}>{match.seats.map(seat => <PlayerCard key={seat.id} seat={seat} look={lookOf(seat)} status={statusOf(seat)} active={running && (waiting.length > 0 ? waiting.includes(seat.id) : seat.id === match.turn.seatId)} mine={seat.id === me?.id} winner={match.winnerSeatIds.includes(seat.id)} busy={busy}
			remove={host && room.running && !seat.removed && !online(seat) ? function () { askConfirmation(FI.table.removeConfirm(seat.name), function () { void command({ kind: "remove", seatId: seat.id }); }); } : undefined} />)}</ul>
		<div className="bath__middle">
			{!running && <Standings match={match} lookOf={lookOf} host={host} busy={busy} rematch={() => void command({ kind: "rematch" })} lobby={() => void command({ kind: "lobby" })} />}
			{running && (!shown || match.pile.length > 0) && <Pile match={match} nameOf={nameOf} />}
			{reveal && <RevealPanel event={reveal} nameOf={nameOf} />}
		</div>
		{running && <div className="bath__panel">
			<div className="bath__heading">
				<h2 className="bath__title">{title}</h2>
				{!me && <p>{FI.table.watching}</p>}
				{!open && <span className="pause" role="timer"><span>{FI.table.pause(Math.ceil(left / 1000))}</span><i style={{ width: `${Math.min(100, 100 * left / match.pauseMs)}%` }} /></span>}
				{canSkip && <button type="button" className="button button--quiet button--compact" disabled={busy} onClick={function () { askConfirmation(FI.table.skipConfirm(active.name), function () { void command({ kind: "skip-turn" }); }); }}>{FI.table.skip}</button>}
			</div>
			{tutorial && me && <Tutorial lessons={LESSONS} context={{ match, mine: myTurn, asked: askedMe, mayDoubt }} moment={myTurn || askedMe ? String(lastNumber) : ""} matchId={match.id} stop={stopTutorial} />}
			{me && !match.settled && match.pile.length > 0 && <div className="doubt" role="group" aria-label={FI.table.doubt}>
				{(["rank", "suit"] as const).map(trait => <button key={trait} type="button" className="button button--doubt button--large" disabled={busy || !mayDoubt} onClick={() => act({ type: "challenge", trait })}>{FI.table.wrong[trait]}</button>)}
				{askedMe && <button type="button" className="button button--large" disabled={busy || letBe === asked} onClick={() => setLetBe(asked)}>{FI.table.letBe}</button>}
			</div>}
			{me && match.lastCard && !askedMe && waiting.length > 0 && me.id !== match.pile.at(-1)?.seatId && <p>{FI.table.letBeDone}</p>}
			{me && <HandPanel match={match} mine={myTurn} ready={open && !busy} act={act} />}
		</div>}
		<div className="bath__more">
			<Spectators members={spectatorsOf(room, match.seats)} me={room.me} badge={member => <Bather look={room.lobby.looks[member.id]!} size="small" />} />
			<details className="journal"><summary>{FI.table.journal}</summary><ol className="journal__lines">{match.log.slice(-JOURNAL_LINES).reverse().map(event => <li key={event.number}>{describe(event, nameOf)}</li>)}</ol></details>
		</div>
		<TurnCall mine={myTurn || askedMe} ready={open} ring={() => play("turn")} />
	</main>;
}
