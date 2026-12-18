import type { ReactElement } from "react";
import { CoasterImage } from "@takahuone/kit/web";
import { CHARACTERS } from "../protocol";
import { PICKY_DISH, type Card, type FoodId, type Gull, type Portion } from "../rules/cards";
import { portionOf, type Order } from "../rules/tally";
import { ART, asset } from "./assets";
import { FI } from "./strings.fi";

type Menu = readonly FoodId[];
export function gullEffect(gull: Gull, menu: Menu): string { return FI.gulls[gull].effect(FI.foods[menu[PICKY_DISH]!]); }

/** As many pictures as there are portions, and the number, so that it reads at a glance. */
export function Food({ portion, menu, named = false }: { portion: Portion; menu: Menu; named?: boolean }): ReactElement {
	const food = menu[portion.dish]!;
	return <span className={`food food--${portion.dish} food--x${portion.count}`} role="img" aria-label={FI.portion(food, portion.count)}>
		<span className="food__pictures" aria-hidden="true">{Array.from({ length: portion.count }, (_, index) => <img key={index} src={asset(ART.foods[food])} alt="" draggable={false} />)}</span>
		<b className="food__count" aria-hidden="true">{portion.count}</b>
		{named && <span className="food__name" aria-hidden="true">{FI.foods[food]}</span>}
	</span>;
}
/** A card in the kitchen or a drawn one. A hidden card shows its back. */
export function CardFace({ card, menu, label }: { card: Card | null; menu: Menu; label?: string }): ReactElement {
	if (!card) { return <span className="card card--hidden"><b aria-hidden="true">?</b><small>{label ?? FI.table.hidden}</small></span>; }
	if (card.kind === "gull") { return <span className="card card--gull" title={gullEffect(card.gull, menu)}><img src={asset(ART.gulls[card.gull])} alt={FI.gulls[card.gull].name} draggable={false} /><small>{gullEffect(card.gull, menu)}</small></span>; }
	return <span className="card"><Food portion={card.sides[0]} menu={menu} /><Food portion={card.sides[1]} menu={menu} /></span>;
}
/** Every other customer is one of the town's night owls, the rest are those of the group's characters who do not work tonight. `place` is the order's place in the round, so everyone in the queue is a different person. */
export function customerOf(place: number, round: number, working: readonly number[]): string {
	const turn = Math.floor(place / 2);
	if (place % 2 === 1) { return ART.customers[(turn + round) % ART.customers.length]!; }
	const free = CHARACTERS.filter((_, index) => !working.includes(index));
	return `heads/${free[(turn + round * 4) % free.length]!}.jpg`;
}
export function Ticket({ order, menu, customer, eaten }: { order: Order; menu: Menu; customer: string; eaten: boolean }): ReactElement {
	return <span className={`ticket${eaten ? " ticket--eaten" : ""}${order.gull ? " ticket--turned" : ""}`}>
		<CoasterImage className="ticket__customer" fallback={asset(customer)} alt="" draggable={false} />
		<Food portion={portionOf(order)} menu={menu} />
		{order.gull && <img className="ticket__gull" src={asset(ART.gulls[order.gull])} alt={FI.table.turned} title={FI.table.turned} />}
		{eaten && <small>{FI.table.eaten}</small>}
	</span>;
}
