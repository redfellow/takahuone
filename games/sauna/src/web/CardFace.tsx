import type { ReactElement } from "react";
import { SUITS, type Card, type Suit } from "../rules/index";
import { asset } from "./assets";
import { FI } from "./strings.fi";

export function SuitIcon({ suit }: { suit: Suit }): ReactElement { return <img className="suit-icon" src={asset(`art/${suit}.webp`)} alt="" draggable={false} />; }
/** A card face up. The half-truths show every number and every scent, and the trait that always lies is crossed out. */
export function CardFace({ card }: { card: Pick<Card, "suit" | "rank"> }): ReactElement {
	const kind = card.suit === "any" ? "any-suit" : card.suit ?? "any-rank";
	return <span className={`card card--${kind}`} aria-hidden="true">
		<strong className="card__rank">{typeof card.rank === "number" ? card.rank : "1–10"}</strong>
		<img className="card__picture" src={asset(`art/face-${kind}.webp`)} alt="" draggable={false} />
		<small className="card__suit">{card.suit === "any" || card.suit === null ? SUITS.map(suit => <span key={suit} className="card__scent"><SuitIcon suit={suit} /></span>) : FI.suit[card.suit]}</small>
	</span>;
}
export function CardBack(): ReactElement { return <span className="card card--back" aria-hidden="true"><img src={asset("art/back.webp")} alt="" draggable={false} /></span>; }
