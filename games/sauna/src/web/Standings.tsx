import type { ReactElement } from "react";
import type { PlayerLook } from "../protocol";
import type { MatchView, PublicSeat } from "../rules/view";
import { asset } from "./assets";
import { Bather } from "./Bather";
import { FI } from "./strings.fi";

interface StandingsProps { match: MatchView; lookOf: (seat: PublicSeat) => PlayerLook; host: boolean; busy: boolean; rematch: () => void; lobby: () => void }
/** How the match ended, what everyone's points are made of, and what they will be remembered for. */
export function Standings({ match, lookOf, host, busy, rematch, lobby }: StandingsProps): ReactElement {
	const won = (seat: PublicSeat): boolean => match.winnerSeatIds.includes(seat.id);
	const winners = match.seats.filter(won).map(seat => seat.name);
	const ranked = match.seats.filter(seat => !seat.removed).toSorted((a, b) => Number(won(b)) - Number(won(a)) || b.score - a.score);
	return <section className="standings" aria-label={FI.end.total}>
		<img className={`standings__stove${match.endReason === "stove" ? " standings__stove--out" : ""}`} src={asset(match.endReason === "stove" ? "art/stove-out.webp" : "art/trophy.webp")} alt="" />
		<h2 className="standings__title" role="status">{winners.length === 0 ? FI.end.noWinner : winners.length > 1 ? FI.end.shared(FI.names(winners)) : FI.end.winner(winners[0]!)}</h2>
		<p className="standings__reason">{FI.end.reason[match.endReason!]}</p>
		<table className="standings__table">
			<thead><tr><th scope="col">{FI.end.player}</th><th scope="col">{FI.end.won}</th><th scope="col">{FI.end.trophies}</th><th scope="col">{FI.end.hand}</th><th scope="col">{FI.end.total}</th></tr></thead>
			<tbody>{ranked.map(seat => <tr key={seat.id} className={won(seat) ? "standings__winner" : undefined}>
				<th scope="row"><span className="standings__player"><Bather look={lookOf(seat)} size="small" /><span>{seat.name}</span></span></th>
				<td>{seat.won}</td><td>{seat.trophies * 10}</td><td>{seat.cards > 0 ? `−${seat.cards}` : 0}</td><td className="standings__total">{FI.table.score(seat.score)}</td>
			</tr>)}</tbody>
		</table>
		{match.awards.length > 0 && <section className="awards" aria-label={FI.awards.title}>
			<h3 className="awards__title">{FI.awards.title}</h3>
			<ul className="awards__list">{match.awards.map(function (award) {
				const { title, copy, reason } = FI.awards[award.key];
				const holders = award.seatIds.map(id => match.seats.find(seat => seat.id === id)!);
				return <li key={award.key} className="award">
					<div className="award__heads">{holders.map(seat => <Bather key={seat.id} look={lookOf(seat)} size="small" />)}<strong>{FI.names(holders.map(seat => seat.name))}</strong></div>
					<h4 className="award__title">{title}</h4>
					<p className="award__copy">{copy}</p>
					<small className="award__reason">{typeof reason === "function" ? reason(award.count ?? 0) : reason}</small>
				</li>;
			})}</ul>
		</section>}
		{host ? <div className="standings__actions">
			<button type="button" className="button button--primary button--large" disabled={busy} onClick={rematch}>{FI.end.rematch}</button>
			<button type="button" className="button button--large" disabled={busy} onClick={lobby}>{FI.end.lobby}</button>
		</div> : <p>{FI.end.waitHost}</p>}
	</section>;
}
