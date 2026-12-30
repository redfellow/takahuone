import type { ReactElement } from "react";
import type { Card, Suit } from "../rules/index";
import { asset } from "./assets";
import { FI } from "./strings.fi";

export function SuitIcon({ suit }: { suit: Suit }): ReactElement { return <img className="suit-icon" src={asset(`art/${suit}.webp`)} alt="" draggable={false} />; }
/** A card face up. A wild card is all picture: an asterisk above every scent or every number that it counts as. Its texts are empty places that a challenge can ring. */
export function CardFace({ card }: { card: Pick<Card, "suit" | "rank"> }): ReactElement {
	const kind = card.suit === "any" ? "any-suit" : card.suit ?? "any-rank";
	return <span className={`card card--${kind}`} aria-hidden="true">
		<strong className="card__rank">{typeof card.rank === "number" ? card.rank : null}</strong>
		<img className="card__picture" src={asset(`art/face-${kind}.webp`)} alt="" draggable={false} />
		<small className="card__suit">{card.suit === "any" || card.suit === null ? null : FI.suit[card.suit]}</small>
	</span>;
}
export function CardBack(): ReactElement { return <span className="card card--back" aria-hidden="true"><img src={asset("art/back.webp")} alt="" draggable={false} /></span>; }
