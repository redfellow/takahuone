// The grill as one seller sees it: the kitchen's cards, the board of orders and the turn.
import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { SKIP_AFTER_MS } from "@takahuone/kit/protocol";
import { Spectators, spectatorsOf, TurnCall, Tutorial, type TableProps } from "@takahuone/kit/web";
import type { LobbyChoice, LobbyView, PlayerLook } from "../protocol";
import { DISHES } from "../rules/cards";
import type { GameAction } from "../rules/index";
import { tally } from "../rules/tally";
import type { MatchView, PublicSeat, SeenKitchenCard } from "../rules/view";
import { ART, asset } from "./assets";
import { CardFace, customerOf, Ticket } from "./Cards";
import { describe } from "./describe";
import { LESSONS } from "./lessons";
import { FinalStandings, RoundResults } from "./Results";
import { colourOf, Seller } from "./Seller";
import { play } from "./sound";
import { FI } from "./strings.fi";
import { TurnPanel } from "./TurnPanel";

const JOURNAL_LINES = 40;

/** Plays the sounds of what has happened since the last look at the match. */
function useEventSounds({ log }: MatchView): void {
	const heard = useRef(log.at(-1)?.number ?? 0);
	useEffect(function () {
		const fresh = log.filter(event => event.number > heard.current);
		heard.current = log.at(-1)?.number ?? heard.current;
		if (fresh.some(event => event.type === "bell")) {
			const finale = fresh.some(event => event.type === "end");
			play("bell");
			const timer = window.setTimeout(() => play(finale ? "win" : "scold"), 900);
			return function () { clearTimeout(timer); };
		}
		if (fresh.some(event => event.type === "gull")) { play("gull"); }
		else if (fresh.some(event => event.type === "order")) { play("order"); }
		return undefined;
	}, [log]);
}

/** What has been ordered of each dish against what the viewer can see of it. Orders that a gull in sight has eaten are left out. */
function Board({ match, playing }: { match: MatchView; playing: boolean }): ReactElement {
	const { ordered, stock } = tally(match.orders, match.kitchen.flatMap(entry => entry.card ? [entry.card] : []));
	return <section className="board" aria-label={FI.table.board}><ul className="board__dishes">{DISHES.map(function (dish) {
		const food = FI.foods[match.menu[dish]!];
		const sold = ordered[dish]!;
		const seen = stock[dish]!;
		const over = playing && sold > 0 ? Math.max(0, sold - seen) : 0;
		// One too many is often covered by the viewer's own card, so it is only a maybe.
		const state = over === 0 ? "" : over === 1 ? " dish--maybe" : " dish--over";
		return <li key={dish} className={`dish dish--${dish}${state}`} aria-label={FI.table.dish(food, sold, seen, playing)}>
			<img src={asset(ART.foods[match.menu[dish]!])} alt="" draggable={false} />
			<strong className="dish__name">{food}</strong>
			<span className="dish__sum"><b key={sold} className="dish__ordered">{sold}</b><i>/</i><span>{playing ? seen : "?"}{playing && <small>+?</small>}</span></span>
			<small className="dish__words">{over > 0 ? FI.table.over(over) : `${FI.table.ordered} / ${FI.table.seen}`}</small>
		</li>;
	})}</ul></section>;
}

interface SeatProps { seat: PublicSeat; entry: SeenKitchenCard | undefined; match: MatchView; look: PlayerLook; active: boolean; mine: boolean; online: boolean; busy: boolean; remove?: () => void }
function SeatCard({ seat, entry, match, look, active, mine, online, busy, remove }: SeatProps): ReactElement {
	const note = seat.removed ? FI.table.removed : !online ? FI.table.offline : match.sellerId === seat.id ? FI.table.lastSeller : "";
	return <li className={`seat${active ? " seat--active" : ""}${mine ? " seat--mine" : ""}${seat.removed ? " seat--removed" : ""}`} style={{ "--player-colour": colourOf(look) } as CSSProperties}>
		<div className="seat__who"><Seller look={look} /><div className="seat__text"><strong className="seat__name">{seat.name}</strong><small title={FI.table.scoldings(seat.scoldings)}>{FI.table.points(seat.points)}</small>{note && <small className="seat__note">{note}</small>}</div></div>
		{entry && <CardFace key={match.round} card={entry.card} menu={match.menu} label={mine ? FI.table.ownHint : undefined} />}
		{remove && <button type="button" className="button button--danger button--compact" disabled={busy} onClick={remove}>{FI.table.remove(seat.name)}</button>}
	</li>;
}

export function Table({ room, command, busy, serverOffset, askConfirmation, tutorial, stopTutorial }: TableProps<MatchView, LobbyView, GameAction, LobbyChoice>): ReactElement {
	const match = room.match!;
	const mySeat = match.seats.find(seat => seat.personId === room.me && !seat.removed);
	const running = match.endReason === null;
	const host = room.hostId === room.me;
	const active = match.seats.find(seat => seat.id === match.turn.seatId)!;
	const myTurn = running && active.id === mySeat?.id;
	/** How many rounds' results the viewer has closed. Those that ended before they came are not shown. */
	const [closed, setClosed] = useState(match.results.length);
	const result = match.results.length > closed ? match.results.at(-1) : undefined;
	const { lastActionAt } = match.turn;
	const [idleSince, setIdleSince] = useState<number | null>(null);
	const grill = useRef<HTMLDivElement>(null);
	useEventSounds(match);
	// The page may still be scrolled to the lobby's ready button.
	useEffect(function () { if (window.scrollY > 0) { grill.current!.scrollIntoView({ block: "start" }); } }, [match.id]);
	useEffect(function () {
		const timer = window.setTimeout(() => setIdleSince(lastActionAt), Math.max(0, lastActionAt + SKIP_AFTER_MS - (Date.now() + serverOffset)) + 50);
		return function () { clearTimeout(timer); };
	}, [lastActionAt, serverOffset]);
	function online(seat: PublicSeat): boolean { return room.members.find(member => member.id === seat.personId)?.online ?? false; }
	function lookOf(seat: PublicSeat): PlayerLook { return room.lobby.looks[seat.personId] ?? { colour: Number(seat.id.slice(1)), character: Number(seat.id.slice(1)) }; }
	function nameOf(seatId: string): string { return match.seats.find(seat => seat.id === seatId)?.name ?? ""; }
	function act(action: GameAction): void { void command({ kind: "game", action }); }
	const working = match.seats.map(seat => lookOf(seat).character);
	function customer(place: number, round: number): string { return customerOf(place, round, working); }
	const canSkip = host && room.running && (!online(active) || idleSince === lastActionAt);
	const openCard = match.kitchen.find(entry => entry.seatId === null);
	const { eaten } = tally(match.orders, match.kitchen.flatMap(entry => entry.card ? [entry.card] : []));
	const latest = match.log.at(-1);
	const journal = match.log.slice(-JOURNAL_LINES).reverse();

	return <main ref={grill} className={`grill${myTurn ? " grill--my-turn" : ""}${running ? "" : " grill--ended"}`}>
		{!running && <FinalStandings match={match} lookOf={lookOf} host={host} busy={busy} rematch={() => void command({ kind: "rematch" })} lobby={() => void command({ kind: "lobby" })} />}
		{running && <>
			<div className="grill__status"><strong>{FI.table.round(match.round)}</strong><span className="grill__next">{FI.table.next(match.nextPoints)}</span><span>{FI.table.left(match.left)}</span></div>
			<section className="kitchen" aria-label={FI.table.kitchen}>
				<ul className="kitchen__seats">
					{match.seats.map(seat => <SeatCard key={seat.id} seat={seat} entry={match.kitchen.find(entry => entry.seatId === seat.id)} match={match} look={lookOf(seat)} active={seat.id === active.id} mine={seat.id === mySeat?.id} online={online(seat)} busy={busy}
						remove={host && room.running && !seat.removed && !online(seat) ? function () { askConfirmation(FI.table.removeConfirm(seat.name), function () { void command({ kind: "remove", seatId: seat.id }); }); } : undefined} />)}
					{openCard && <li className="seat seat--open"><strong className="seat__name">{FI.table.open}</strong><CardFace key={match.round} card={openCard.card} menu={match.menu} /></li>}
				</ul>
			</section>
			<Board match={match} playing={mySeat !== undefined} />
			<section className="orders" aria-label={FI.table.orders}>
				{match.orders.length === 0 ? <p className="orders__none">{FI.table.noOrders}</p> : <ul className="tickets">{match.orders.map((order, index) => <li key={`${match.round}-${order.card.id}-${order.side}`}><Ticket order={order} menu={match.menu} customer={customer(index, match.round)} eaten={eaten.includes(index)} /></li>)}</ul>}
				<p className="caption" role="status">{latest && describe(latest, match.menu, nameOf)}</p>
			</section>
			{tutorial && mySeat && !result && <Tutorial lessons={LESSONS} context={{ match, mine: myTurn }} moment={myTurn ? `${match.turn.phase}-${match.moment}` : ""} matchId={match.id} stop={stopTutorial} />}
			<div className="grill__turn"><TurnPanel match={match} active={active} mine={myTurn} watching={!mySeat} busy={busy} act={act}>
				{canSkip && <button type="button" className="button button--quiet button--compact" disabled={busy} onClick={function () { askConfirmation(FI.table.skipConfirm(active.name), function () { void command({ kind: "skip-turn" }); }); }}>{FI.table.skip}</button>}
			</TurnPanel></div>
		</>}
		<div className="grill__people">
			<Spectators members={spectatorsOf(room, match.seats)} me={room.me} badge={member => <Seller look={room.lobby.looks[member.id]!} size="small" />} />
			<details className="journal"><summary>{FI.table.journal}</summary><ol className="journal__lines">{journal.map(event => <li key={event.number}>{describe(event, match.menu, nameOf)}</li>)}</ol></details>
		</div>
		<TurnCall mine={myTurn} ready={!result} ring={function () { play("turn"); }} />
		{result && <RoundResults result={result} match={match} lookOf={lookOf} customer={customer} close={() => setClosed(match.results.length)} />}
	</main>;
}
