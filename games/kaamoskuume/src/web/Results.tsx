import type { ReactElement } from "react";
import { Modal } from "@takahuone/kit/web";
import type { PlayerLook } from "../protocol";
import type { ExpeditionResult, SeatResult } from "../rules/index";
import type { PublicMatch, PublicSeat } from "../rules/view";
import { Nugget } from "./Nugget";
import { Prospector } from "./Prospector";
import { FI } from "./strings.fi";

function points(result: ExpeditionResult["seats"][number] | undefined): number { return result?.gold.reduce((sum, gold) => sum + gold.value, 0) ?? 0; }
function wasCaught(entry: SeatResult): boolean { return entry.caught ?? entry.lost > 0; }
function caughtText(entry: SeatResult): string { return entry.lost > 0 ? FI.results.lost(entry.lost) : FI.table.caught; }

/** What an ended expedition brought: the values are seen here for the first time. */
export function ExpeditionResults({ result, seats, lookOf, close }: { result: ExpeditionResult; seats: readonly PublicSeat[]; lookOf: (seat: PublicSeat) => PlayerLook; close: () => void }): ReactElement {
	const brought = result.seats.some(entry => entry.gold.length > 0);
	return <Modal close={close}><div className="results">
		<h2 className={`results__title results__title--${brought ? "home" : "lost"}`}>{FI.results.title(result.expedition)}</h2>
		<ul className="results__list">{result.seats.map(function (entry) {
			const seat = seats.find(candidate => candidate.id === entry.seatId)!;
			return <li key={entry.seatId} className="results__row">
				<Prospector look={lookOf(seat)} caught={wasCaught(entry)} />
				<div className="results__haul"><strong>{seat.name}</strong>
					{entry.gold.length > 0 && <span className="results__gold">{entry.gold.map((gold, index) => <Nugget key={index} levels={[gold.level]} value={gold.value} />)}</span>}
					{entry.gold.length === 0 && !wasCaught(entry) && <small>{FI.results.nothing}</small>}
					{wasCaught(entry) && <small className="results__lost">{caughtText(entry)}</small>}
				</div>
				<strong className="results__points">{FI.results.points(points(entry))}</strong>
			</li>;
		})}</ul>
		{result.stashes && result.stashes.length > 0 && <div className="results__stashes"><strong>{FI.results.stashes}</strong>
			<ol>{result.stashes.map((stash, index) => <li key={index} aria-label={FI.piece(stash)}>{stash.map((level, place) => <Nugget key={place} levels={[level]} />)}</li>)}</ol>
		</div>}
		<button type="button" className="button button--primary" onClick={close}>{FI.results.close}</button>
	</div></Modal>;
}

interface FinalProps { match: PublicMatch; lookOf: (seat: PublicSeat) => PlayerLook; host: boolean; busy: boolean; rematch: () => void; lobby: () => void }
export function FinalStandings({ match, lookOf, host, busy, rematch, lobby }: FinalProps): ReactElement {
	const winners = match.seats.filter(seat => match.winnerSeatIds.includes(seat.id)).map(seat => seat.name);
	const ranked = match.ranking.map(id => match.seats.find(seat => seat.id === id)!);
	return <section className="standings" aria-label={FI.end.total}>
		<h2 className="standings__title" role="status">{winners.length === 0 ? FI.end.noWinner : winners.length > 1 ? FI.end.shared(FI.names(winners)) : FI.end.winner(winners[0]!)}</h2>
		{ranked.length > 0 && <div className="standings__scroll"><table className="standings__table">
			<thead><tr><th scope="col">{FI.end.player}</th>{match.results.map(result => <th scope="col" key={result.expedition}><abbr title={FI.end.expedition(result.expedition)}>{result.expedition}.</abbr></th>)}<th scope="col">{FI.end.total}</th></tr></thead>
			<tbody>{ranked.map(seat => <tr key={seat.id} className={match.winnerSeatIds.includes(seat.id) ? "standings__winner" : undefined}>
				<th scope="row"><span className="standings__player"><Prospector look={lookOf(seat)} size="small" /><span>{seat.name}</span></span></th>
				{match.results.map(function (result) {
					const entry = result.seats.find(candidate => candidate.seatId === seat.id);
					return <td key={result.expedition}><div className="standings__entry">
						<strong>{points(entry)}</strong>
						{entry && entry.gold.length > 0 && <span className="standings__gold">{entry.gold.map((gold, index) => <Nugget key={index} levels={[gold.level]} value={gold.value} />)}</span>}
						{entry && wasCaught(entry) && <small title={caughtText(entry)} aria-label={caughtText(entry)}>🐺{entry.lost > 0 && ` −${entry.lost}`}</small>}
					</div></td>;
				})}
				<td className="standings__total">{seat.score}</td>
			</tr>)}</tbody>
		</table></div>}
		{match.awards.length > 0 && <section className="awards" aria-label={FI.awards.title}>
			<h3 className="awards__title">{FI.awards.title}</h3>
			<ul className="awards__list">{match.awards.map(function (award) {
				const { title, copy, reason } = FI.awards[award.key];
				const holders = award.seatIds.map(id => match.seats.find(seat => seat.id === id)!);
				return <li key={award.key} className="award">
					<div className="award__heads">{holders.map(seat => <Prospector key={seat.id} look={lookOf(seat)} size="small" />)}<strong>{FI.names(holders.map(seat => seat.name))}</strong></div>
					<h4 className="award__title">{title}</h4>
					<p className="award__copy">{copy}</p>
					<small className="award__reason">{typeof reason === "function" ? reason(award.count ?? 0) : reason}</small>
				</li>;
			})}</ul>
		</section>}
		{host ? <div className="turn__choices">
			<button type="button" className="button button--primary button--large" disabled={busy} onClick={rematch}>{FI.end.rematch}</button>
			<button type="button" className="button button--large" disabled={busy} onClick={lobby}>{FI.end.lobby}</button>
		</div> : <p className="turn__facts">{FI.end.waitHost}</p>}
	</section>;
}
