// The sauna as one person sees it: the stove with its pile, the other bathers, the challenges and the viewer's own cards.
import { useEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { SKIP_AFTER_MS } from "@takahuone/kit/protocol";
import { Spectators, spectatorsOf, TurnCall, Tutorial, type TableProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView, PlayerLook } from "../protocol";
import { canChallenge, type GameAction } from "../rules/index";
import type { MatchView, PublicSeat } from "../rules/view";
import { asset } from "./assets";
import { Bather, colourOf } from "./Bather";
import { CardBack, CardFace, SuitIcon } from "./CardFace";
import { describe, openReveal, openTrophy, previousReveal, soundOf, type Reveal } from "./describe";
import { HandPanel } from "./HandPanel";
import { LESSONS } from "./lessons";
import { play, VERDICT_MS } from "./sound";
import { Standings } from "./Standings";
import { FI } from "./strings.fi";

const JOURNAL_LINES = 40;
/** How long the challenge that ended the match is looked at before the standings. */
const FINALE_MS = 3400;
/** The time between the sounds of things that happened at once. */
const SOUND_STEP_MS = 1700;
/** With this few players there is room for bigger portraits. */
const FEW_PLAYERS = 3;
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

/** The match as it was before a challenge that is only now being turned over, or null when there is nothing to keep secret. Hands, turns and points would tell the verdict before the card does. */
function useSuspense(match: MatchView, reduced: boolean): MatchView | null {
	const [seen, setSeen] = useState<{ latest: MatchView; before: MatchView | null }>({ latest: match, before: null });
	if (seen.latest !== match) {
		const reveal = openReveal(match.log);
		const fresh = reveal !== null && match.id === seen.latest.id && reveal.number > (seen.latest.log.at(-1)?.number ?? 0);
		setSeen({ latest: match, before: reduced || !reveal ? null : fresh ? seen.latest : seen.before });
	}
	const { before } = seen;
	const length = match.endReason === null ? VERDICT_MS : FINALE_MS;
	useEffect(function () {
		if (!before) { return undefined; }
		const timer = window.setTimeout(() => setSeen(current => ({ ...current, before: null })), length);
		return function () { clearTimeout(timer); };
	}, [before, length]);
	return before;
}

/** The bar runs by itself from where the pause was when it came to sight, so it moves evenly whatever else the page does. */
function Pause({ left, total }: { left: number; total: number }): ReactElement {
	const [first] = useState(left);
	return <span className="pause" role="timer"><span>{FI.table.pause(Math.ceil(left / 1000))}</span><i style={{ "--from": Math.min(1, first / total), animationDuration: `${first}ms` } as CSSProperties} /></span>;
}
/** Celebrates a golden ladle and tells what it is worth. */
function TrophyWon({ name, drew }: { name: string; drew: number }): ReactElement {
	return <div className="ladle" role="status"><img src={asset("art/trophy.webp")} alt="" /><div><strong>{FI.table.trophyWon(name)}</strong><small>{FI.table.trophyWorth(drew)}</small></div></div>;
}

interface PlayerProps { seat: PublicSeat; trophiesToWin: number; look: PlayerLook; status: string; active: boolean; mine: boolean; winner: boolean; busy: boolean; remove?: () => void }
function PlayerCard({ seat, trophiesToWin, look, status, active, mine, winner, busy, remove }: PlayerProps): ReactElement {
	return <li className={`player${active ? " player--active" : ""}${mine ? " player--mine" : ""}${winner ? " player--winner" : ""}${seat.removed ? " player--removed" : ""}`} style={{ "--player-colour": colourOf(look) } as CSSProperties}>
		<Bather look={look} />
		<div className="player__text"><strong className="player__name">{seat.name}</strong><small>{status}</small></div>
		{!seat.removed && <div className="player__facts">
			<span className="player__fact" role="img" aria-label={FI.table.handCount(seat.cards)} title={FI.table.handCount(seat.cards)}><img src={asset("art/back.webp")} alt="" />{seat.cards}</span>
			<span className="player__fact player__trophies" role="img" aria-label={FI.table.trophyCount(seat.trophies)} title={FI.table.trophyCount(seat.trophies)}>{Array.from({ length: trophiesToWin }, (_, index) => <img key={index} className={index < seat.trophies ? "" : "player__trophy--missing"} src={asset("art/trophy.webp")} alt="" />)}</span>
			<span className="player__score" title={FI.table.wonCount(seat.won)}>{FI.table.score(seat.score)}</span>
		</div>}
		{remove && <button type="button" className="button button--danger button--compact player__remove" disabled={busy} onClick={remove}>{FI.table.remove(seat.name)}</button>}
	</li>;
}

/** The lit stove in its corner of the sauna. The flames are pictures of their own behind the glass, so that the fire can move; the style sheet knows where the glass is. */
function Stove({ children }: { children?: ReactNode }): ReactElement {
	return <div className="stove__scene">
		<img className="stove__art" src={asset("art/stove.webp")} alt="" />
		<div className="stove__glow" aria-hidden="true" />
		<div className="stove__fire" aria-hidden="true">{[2, 1, 3, 2, 1].map((flame, index) => <img key={index} src={asset(`art/flame-${flame}.webp`)} alt="" />)}</div>
		{children}
	</div>;
}

/** Turns the challenged card over on the stove, beside the card it was claimed to be: first who doubts what, then the card, then who was right. With reduced motion everything is there at once. */
function RevealPanel({ event, nameOf, challenger, children }: { event: Reveal; nameOf: (seatId: string) => string; challenger: ReactNode; children: ReactNode }): ReactElement {
	const caught = event.winnerId === event.seatId;
	const loserId = caught ? event.targetId : event.seatId;
	return <section className={`stove reveal reveal--${caught ? "caught" : "honest"}`} style={{ "--turned": `${VERDICT_MS}ms` } as CSSProperties} role="status">
		<div className="stove__picture">
			<Stove />
			<div className={`reveal__cards reveal__cards--${event.trait}`}>
				<div className="reveal__side reveal__side--claim"><small className="reveal__label">{FI.reveal.claim}</small><CardFace card={event.claim} /></div>
				<div className="reveal__side"><small className="reveal__label">{FI.reveal.card}</small><div className="reveal__flip"><CardBack /><CardFace card={event.card} /><span className="reveal__steam" aria-hidden="true"><i /><i /><i /><i /><i /></span></div></div>
			</div>
		</div>
		<div className="reveal__text">
			<div className="reveal__accusation">{challenger}<strong className="reveal__title">{FI.reveal.title(nameOf(event.seatId), event.trait)}</strong></div>
			<span className="reveal__was">{FI.reveal.was(FI.card(event.card), FI.claim(event.claim))}</span>
			<strong className="reveal__verdict">{caught ? FI.reveal.caught(nameOf(event.targetId)) : FI.reveal.honest(nameOf(event.targetId), event.trait)}</strong>
			<span className="reveal__result">{FI.reveal.result(nameOf(event.winnerId), event.cards, nameOf(loserId), event.drew)}</span>
			{children}
		</div>
	</section>;
}
/** What came of the pile before this one, in one line. */
function Previous({ event, nameOf }: { event: Reveal; nameOf: (seatId: string) => string }): ReactElement {
	return <small className="stove__previous">{FI.reveal.previous(FI.card(event.card), nameOf(event.winnerId), event.cards, nameOf(event.winnerId === event.seatId ? event.targetId : event.seatId), event.drew)}</small>;
}

/** The face-down pile on the stove, with its latest claim in letters that can be read across the room and under it whatever can be answered to it. */
function Pile({ match, nameOf, children }: { match: MatchView; nameOf: (seatId: string) => string; children: ReactNode }): ReactElement {
	const top = match.pile.at(-1);
	const earlier = match.pile.slice(0, -1).slice(-EARLIER).reverse();
	const previous = previousReveal(match.log, match.pile.length);
	return <div className="stove">
		<div className="stove__picture">
			<Stove>
				{top && <div className="stove__pile" key={match.pile.length}>{match.pile.slice(-3).map((_, index) => <CardBack key={index} />)}</div>}
				{top && <div className="stove__steam" aria-hidden="true"><i /><i /><i /></div>}
			</Stove>
		</div>
		<div className="stove__claim">
			{top ? <div className="stove__top" role="status">
				<span>{FI.table.claims(nameOf(top.seatId))}</span>
				<strong className={`stove__words stove__words--${top.claim.suit}`}><SuitIcon suit={top.claim.suit} />{FI.claim(top.claim)}</strong>
				{match.lastCard && <strong className="stove__last">{FI.table.lastCard}</strong>}
				<small>{FI.table.pileCount(match.pile.length)}{match.settled ? ` · ${FI.table.settled}` : ""}</small>
			</div> : <div className="stove__top"><strong className="stove__words">{FI.table.emptyPile}</strong><small>{FI.table.emptyHint}</small></div>}
			{earlier.length > 0 && <ol className="stove__earlier" aria-label={FI.table.earlier}>{earlier.map((played, index) => <li key={match.pile.length - index}><SuitIcon suit={played.claim.suit} />{played.claim.rank}</li>)}</ol>}
			{previous && <Previous event={previous} nameOf={nameOf} />}
		</div>
		<div className="stove__answer">{children}</div>
	</div>;
}

export function Table({ room, command, busy, reduced, serverOffset, askConfirmation, tutorial, stopTutorial }: TableProps<MatchView, LobbyView, GameAction, LobbyChoice>): ReactElement {
	const latest = room.match!;
	const before = useSuspense(latest, reduced);
	const turning = before !== null;
	const match: MatchView = before ? { ...before, pile: latest.pile, settled: latest.settled, lastCard: null } : latest;
	const running = match.endReason === null;
	const me = match.seats.find(seat => seat.personId === room.me && !seat.removed);
	const host = room.hostId === room.me;
	const waiting = match.lastCard?.waiting ?? [];
	const askedMe = me !== undefined && waiting.includes(me.id);
	const myTurn = running && !turning && me !== undefined && !match.lastCard && match.turn.seatId === me.id;
	const active = match.seats.find(seat => seat.id === (waiting[0] ?? match.turn.seatId))!;
	const left = useTimeLeft(running ? match.turn.openAt : 0, serverOffset);
	const open = left === 0;
	const mayDoubt = !turning && me !== undefined && canChallenge(match, me.id) && (!match.lastCard || askedMe);
	const lastNumber = latest.log.at(-1)?.number ?? 0;
	const table = useRef<HTMLElement>(null);
	// The page may still be scrolled to the lobby's ready button.
	useEffect(function () { if (window.scrollY > 0) { table.current!.scrollIntoView({ block: "start" }); } }, [match.id]);

	const heard = useRef(lastNumber);
	useEffect(function () {
		const fresh = latest.log.filter(event => event.number > heard.current).map(soundOf).filter(sound => sound !== null);
		heard.current = lastNumber;
		// A last challenge, the ladle it gave and the end of the match may come at once.
		fresh.slice(-3).forEach((sound, index) => window.setTimeout(() => play(sound), index * SOUND_STEP_MS));
	}, [lastNumber, latest.log]);

	// The card stays in sight until somebody goes on.
	const reveal = openReveal(latest.log);
	const trophy = openTrophy(latest.log);
	const ladle = trophy && <TrophyWon key={trophy.number} name={nameOf(trophy.seatId)} drew={trophy.drew} />;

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
	const canSkip = host && !turning && room.running && open && active.id !== me?.id && (!online(active) || idleSince === lastActionAt);
	function lookOf(seat: PublicSeat): PlayerLook { return room.lobby.looks[seat.personId] ?? { colour: Number(seat.id.slice(1)), character: Number(seat.id.slice(1)) }; }
	function nameOf(seatId: string): string { return match.seats.find(seat => seat.id === seatId)?.name ?? ""; }
	function act(action: GameAction): void { void command({ kind: "game", action }); }
	function statusOf(seat: PublicSeat): string {
		if (seat.removed) { return FI.table.removed; }
		if (running && !online(seat)) { return FI.table.offline; }
		if (!running) { return FI.table.wonCount(seat.won); }
		if (match.lastCard) { return waiting.includes(seat.id) ? FI.table.thinking : seat.id === match.pile.at(-1)?.seatId ? FI.table.lastCard : FI.table.answered; }
		return seat.id === match.turn.seatId && !turning ? FI.table.thinking : FI.table.wonCount(seat.won);
	}
	const title = !running ? "" : turning ? (latest.endReason === null ? FI.reveal.turning : FI.reveal.finale) : askedMe ? FI.table.lastQuestion(nameOf(match.pile.at(-1)!.seatId)) : match.lastCard ? FI.table.waitsFor(waiting.map(nameOf)) : myTurn ? FI.table.yourTurn : FI.table.turnOf(active.name);

	return <main ref={table} className={`bath${myTurn || askedMe ? " bath--mine" : ""}${turning ? " bath--turning" : ""}${running ? "" : " bath--ended"}`}>
		{running && <div className="bath__status">
			<div className="logs" role="meter" aria-label={FI.table.logs} aria-valuemin={0} aria-valuemax={match.fullDeck} aria-valuenow={match.deck} aria-valuetext={FI.table.logsLeft(match.deck)} title={FI.table.logsHint}>
				<img src={asset("art/log.webp")} alt="" /><span className="logs__bar"><i style={{ width: `${100 * match.deck / match.fullDeck}%` }} /></span><strong>{match.deck}</strong>
			</div>
			<span className="prizes" role="img" aria-label={FI.table.trophiesLeft(match.trophiesLeft)} title={FI.table.trophiesLeft(match.trophiesLeft)}><small className="prizes__label">{FI.table.trophiesLabel}</small>{Array.from({ length: match.trophiesLeft }, (_, index) => <img key={index} src={asset("art/trophy.webp")} alt="" />)}</span>
		</div>}
		<ul className={`bath__players${match.seats.length <= FEW_PLAYERS ? " bath__players--few" : ""}`} aria-label={FI.table.players}>{match.seats.map(seat => <PlayerCard key={seat.id} seat={seat} trophiesToWin={match.trophiesToWin} look={lookOf(seat)} status={statusOf(seat)} active={running && !turning && (waiting.length > 0 ? waiting.includes(seat.id) : seat.id === match.turn.seatId)} mine={seat.id === me?.id} winner={match.winnerSeatIds.includes(seat.id)} busy={busy}
			remove={host && room.running && !seat.removed && !online(seat) ? function () { askConfirmation(FI.table.removeConfirm(seat.name), function () { void command({ kind: "remove", seatId: seat.id }); }); } : undefined} />)}</ul>
		<div className="bath__middle">
			{!running && <Standings match={match} lookOf={lookOf} host={host} busy={busy} rematch={() => void command({ kind: "rematch" })} lobby={() => void command({ kind: "lobby" })} />}
			{running && !reveal && <Pile match={match} nameOf={nameOf}>
				{me && !match.settled && match.pile.length > 0 && <div className="doubt" role="group" aria-label={FI.table.doubt}>
					{(["rank", "suit"] as const).map(trait => <button key={trait} type="button" className="button button--doubt button--large" disabled={busy || !mayDoubt} onClick={() => act({ type: "challenge", trait })}>{FI.table.wrong[trait]}</button>)}
					{askedMe && <button type="button" className="button button--large doubt__let-be" disabled={busy || letBe === asked} onClick={() => setLetBe(asked)}>{FI.table.letBe}</button>}
				</div>}
				{!open ? <Pause key={match.turn.openAt} left={left} total={match.pauseMs} />
					: mayDoubt && !match.lastCard && <small className="stove__still">{FI.table.stillDoubt}</small>}
				{ladle}
			</Pile>}
			{reveal && <RevealPanel key={reveal.number} event={reveal} nameOf={nameOf} challenger={<Bather look={lookOf(match.seats.find(seat => seat.id === reveal.seatId)!)} />}>{ladle}</RevealPanel>}
		</div>
		{running && <div className="bath__panel">
			<div className="bath__heading">
				<h2 className="bath__title">{title}</h2>
				{!me && <p>{FI.table.watching}</p>}
				{me && !turning && me.cards > 0 && <span className={`goal${me.cards <= 2 ? " goal--near" : ""}`}><img src={asset("art/trophy.webp")} alt="" />{FI.table.trophyGoal(me.cards, me.trophies)}</span>}
				{canSkip && <button type="button" className="button button--quiet button--compact" disabled={busy} onClick={function () { askConfirmation(FI.table.skipConfirm(active.name), function () { void command({ kind: "skip-turn" }); }); }}>{FI.table.skip}</button>}
			</div>
			{tutorial && me && <Tutorial lessons={LESSONS} context={{ match, mine: myTurn, asked: askedMe, mayDoubt }} moment={myTurn || askedMe ? String(lastNumber) : ""} matchId={match.id} stop={stopTutorial} />}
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
