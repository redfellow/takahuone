import type { ReactElement } from "react";
import type { Card, Suit } from "../rules/index";
import { asset } from "./assets";
import { FI } from "./strings.fi";

export function SuitIcon({ suit }: { suit: Suit }): ReactElement { return <img className="suit-icon" src={asset(`art/${suit}.webp`)} alt="" draggable={false} />; }
/** A card face up. The wild ones show their whole trait and a crossed-out place for the one they lack. */
export function CardFace({ card }: { card: Pick<Card, "suit" | "rank"> }): ReactElement {
	const kind = card.suit === "any" ? "any-suit" : card.suit ?? "any-rank";
	return <span className={`card card--${kind}`} aria-hidden="true">
		<strong className="card__rank">{card.rank === "any" ? "1–10" : card.rank ?? "✕"}</strong>
		<img className="card__picture" src={asset(`art/face-${kind}.webp`)} alt="" draggable={false} />
		<small className="card__suit">{card.suit === "any" ? FI.anySuitShort : card.suit === null ? "✕" : FI.suit[card.suit]}</small>
	</span>;
}
export function CardBack(): ReactElement { return <span className="card card--back" aria-hidden="true"><img src={asset("art/back.webp")} alt="" draggable={false} /></span>; }
