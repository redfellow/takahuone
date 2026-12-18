import type { ReactElement, ReactNode } from "react";
import { canRing, turnable, type GameAction } from "../rules/index";
import { portionOf } from "../rules/tally";
import type { Side } from "../rules/cards";
import type { MatchView, PublicSeat } from "../rules/view";
import { ART, asset } from "./assets";
import { CardFace, Food } from "./Cards";
import { FI } from "./strings.fi";

const SIDES: readonly Side[] = [0, 1];

function Guess({ match, busy, act }: { match: MatchView; busy: boolean; act: (action: GameAction) => void }): ReactElement {
	return <fieldset className="guess"><legend>{FI.table.guess}</legend>
		{[true, false].map(over => <button key={String(over)} type="button" className="button button--compact" aria-pressed={match.guess === over} disabled={busy} onClick={function () { if (match.guess !== over) { act({ type: "guess", moment: match.moment, over }); } }}>{over ? FI.table.guessOver : FI.table.guessFine}</button>)}
	</fieldset>;
}
interface TurnPanelProps { match: MatchView; active: PublicSeat; mine: boolean; watching: boolean; busy: boolean; act: (action: GameAction) => void; children?: ReactNode }
/** Whose turn it is and the legal choices of the player in turn, or a waiting player's guess. `children` are the host's own controls. */
export function TurnPanel({ match, active, mine, watching, busy, act, children }: TurnPanelProps): ReactElement {
	const { phase } = match.turn;
	const { drawn, menu } = match;
	const ring = canRing(match);
	const seller = match.seats.find(seat => seat.id === match.sellerId);
	const facts = !mine ? (watching ? FI.table.watching : FI.table.thinking[phase])
		: phase === "order" ? FI.table.sell
			: phase === "gull" && drawn?.kind === "gull" ? FI.table.gullTurn(FI.gulls[drawn.gull].name)
				: match.left === 0 ? FI.table.empty : ring ? FI.table.choose : FI.table.first;
	return <section className={`turn turn--${phase}${mine ? " turn--mine" : ""}`}>
		<div className="turn__who"><h2 className="turn__title">{mine ? FI.table.yourTurn : FI.table.turnOf(active.name)}</h2><p className="turn__facts">{facts}</p></div>
		{mine && phase === "choose" && <div className="turn__choices">
			<button type="button" className="button button--primary button--large" disabled={busy || match.left === 0} onClick={() => act({ type: "draw" })}>{FI.table.draw}</button>
			{ring && <button type="button" className="button button--bell button--large" disabled={busy} onClick={() => act({ type: "bell" })}><img src={asset(ART.bell)} alt="" /><span>{FI.table.bell}<small className="button__note">{FI.table.bellNote(seller?.name ?? "")}</small></span></button>}
		</div>}
		{mine && phase === "order" && drawn?.kind === "food" && <div className="turn__choices">{SIDES.map(side => <button key={side} type="button" className="button turn__portion" aria-label={FI.table.sellOne(FI.portion(menu[drawn.sides[side].dish]!, drawn.sides[side].count))} disabled={busy} onClick={() => act({ type: "sell", side })}><Food portion={drawn.sides[side]} menu={menu} named /></button>)}</div>}
		{mine && phase === "gull" && <div className="turn__choices">{turnable(match.orders).map(function (index) {
			const order = match.orders[index]!;
			const from = portionOf(order);
			const to = order.card.sides[order.side === 0 ? 1 : 0];
			return <button key={index} type="button" className="button turn__swap" aria-label={FI.table.turnOne(FI.portion(menu[from.dish]!, from.count), FI.portion(menu[to.dish]!, to.count))} disabled={busy} onClick={() => act({ type: "turn-order", order: index })}><Food portion={from} menu={menu} /><span aria-hidden="true">→</span><Food portion={to} menu={menu} /></button>;
		})}</div>}
		{!mine && drawn && <CardFace card={drawn} menu={menu} />}
		{!mine && !watching && match.orders.length > 0 && <Guess match={match} busy={busy} act={act} />}
		{children}
	</section>;
}
