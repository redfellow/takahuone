import type { ReactElement } from "react";
import { Modal } from "@takahuone/kit/web";
import type { PlayerLook } from "../protocol";
import { DISHES } from "../rules/cards";
import type { RoundResult } from "../rules/index";
import type { MatchView, PublicSeat } from "../rules/view";
import { ART, asset } from "./assets";
import { CardFace, Ticket } from "./Cards";
import { Seller } from "./Seller";
import { FI } from "./strings.fi";

interface RoundProps { result: RoundResult; match: MatchView; lookOf: (seat: PublicSeat) => PlayerLook; customer: (place: number, round: number) => string; close: () => void }
/** What the bell revealed: who was right, every dish counted, and the cards that were hidden. */
export function RoundResults({ result, match, lookOf, customer, close }: RoundProps): ReactElement {
	const { menu } = match;
	function nameOf(seatId: string): string { return match.seats.find(seat => seat.id === seatId)?.name ?? ""; }
	const over = result.short.length > 0;
	const right = Object.entries(result.guesses).filter(([, guess]) => guess === over).map(([seatId]) => nameOf(seatId));
	const scolded = match.seats.find(seat => seat.id === result.scoldedId)!;
	return <Modal close={close}><div className={`result result--${over ? "over" : "fine"}`}>
		<header className="result__boss"><img src={asset(ART.boss)} alt="" /><div>
			<h2>{over ? FI.result.over : FI.result.fine}</h2>
			<q>{FI.result.scolds[(result.points * 3 + result.orders.length) % FI.result.scolds.length]}</q>
		</div></header>
		<p>{FI.result.story(nameOf(result.callerId), nameOf(result.sellerId))}</p>
		<p className="result__scolded"><Seller look={lookOf(scolded)} /><strong>{FI.result.scolded(scolded.name, result.points)}</strong></p>
		<table className="result__table"><thead><tr><th scope="col">{FI.result.food}</th><th scope="col">{FI.result.ordered}</th><th scope="col">{FI.result.stock}</th></tr></thead>
			<tbody>{DISHES.map(dish => <tr key={dish} className={result.short.includes(dish) ? "result__short" : undefined}><th scope="row"><img src={asset(ART.foods[menu[dish]!])} alt="" />{FI.foods[menu[dish]!]}</th><td>{result.ordered[dish]}</td><td>{result.stock[dish]}</td></tr>)}</tbody></table>
		<h3>{FI.result.kitchen}</h3>
		<ul className="result__cards">{result.kitchen.map(({ seatId, card }) => <li key={seatId ?? "open"}><strong>{seatId === null ? FI.table.open : nameOf(seatId)}</strong><CardFace card={card} menu={menu} /></li>)}</ul>
		<h3>{FI.result.orders}</h3>
		<ul className="tickets">{result.orders.map((order, index) => <li key={order.card.id}><Ticket order={order} menu={menu} customer={customer(index, result.round)} eaten={result.eaten.includes(index)} /></li>)}</ul>
		{right.length > 0 && <p>{FI.result.right(FI.names(right))}</p>}
		<button type="button" className="button button--primary" onClick={close}>{FI.result.close}</button>
	</div></Modal>;
}

interface FinalProps { match: MatchView; lookOf: (seat: PublicSeat) => PlayerLook; host: boolean; busy: boolean; rematch: () => void; lobby: () => void }
export function FinalStandings({ match, lookOf, host, busy, rematch, lobby }: FinalProps): ReactElement {
	const winners = match.seats.filter(seat => match.winnerSeatIds.includes(seat.id)).map(seat => seat.name);
	const ranked = match.ranking.map(id => match.seats.find(seat => seat.id === id)!);
	return <section className="standings" aria-label={FI.end.table}>
		<h2 className="standings__title" role="status">{winners.length === 0 ? FI.end.noWinner : winners.length > 1 ? FI.end.shared(FI.names(winners)) : FI.end.winner(winners[0]!)}</h2>
		{ranked.length > 0 && <table className="standings__table">
			<thead><tr><th scope="col">{FI.end.player}</th><th scope="col">{FI.end.scoldings}</th><th scope="col">{FI.end.total}</th></tr></thead>
			<tbody>{ranked.map(seat => <tr key={seat.id} className={match.winnerSeatIds.includes(seat.id) ? "standings__winner" : undefined}>
				<th scope="row"><span className="standings__player"><Seller look={lookOf(seat)} size="small" /><span>{seat.name}</span></span></th>
				<td>{seat.scoldings.join(" + ") || "–"}</td><td className="standings__total">{seat.points}</td>
			</tr>)}</tbody>
		</table>}
		{match.awards.length > 0 && <section className="awards" aria-label={FI.awards.title}>
			<h3 className="awards__title">{FI.awards.title}</h3>
			<ul className="awards__list">{match.awards.map(function (award) {
				const { title, copy, reason } = FI.awards[award.key];
				const holders = award.seatIds.map(id => match.seats.find(seat => seat.id === id)!);
				return <li key={award.key} className="award">
					<div className="award__heads">{holders.map(seat => <Seller key={seat.id} look={lookOf(seat)} size="small" />)}<strong>{FI.names(holders.map(seat => seat.name))}</strong></div>
					<h4 className="award__title">{title}</h4><p className="award__copy">{copy}</p><small className="award__reason">{reason(award.count)}</small>
				</li>;
			})}</ul>
		</section>}
		{host ? <div className="turn__choices">
			<button type="button" className="button button--primary button--large" disabled={busy} onClick={rematch}>{FI.end.rematch}</button>
			<button type="button" className="button button--large" disabled={busy} onClick={lobby}>{FI.end.lobby}</button>
		</div> : <p className="turn__facts">{FI.end.waitHost}</p>}
	</section>;
}
