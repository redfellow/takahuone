// The sum that decides a round: what was ordered, what the gulls ate and what the kitchen has. The server, the table and the computer players all count with it.
import { DISHES, PICKY_DISH, TRIPLE, type Card, type Dish, type FoodCard, type Gull, type Portion, type Side } from "./cards";

/** An accepted order. `side` is the half of the card that was sold, and `gull` the gull that turned the order around; nobody can turn it again. */
export interface Order { card: FoodCard; side: Side; seatId: string; gull?: Gull }
export interface Tally {
	/** Portions by dish. Orders that a gull ate are not in `ordered`. */
	ordered: number[]; stock: number[];
	/** The places of the orders that a gull in the kitchen ate. */
	eaten: number[];
	/** Dishes of which more was sold than there is. */
	short: Dish[];
}

export function portionOf(order: Pick<Order, "card" | "side">): Portion { return order.card.sides[order.side]; }
export function isEaten({ dish, count }: Portion, gulls: readonly Gull[]): boolean {
	return (count === TRIPLE && gulls.includes("triple")) || (dish === PICKY_DISH && gulls.includes("picky"));
}
export function stockOf(cards: readonly Card[]): number[] {
	const stock = [0, 0, 0, 0];
	for (const card of cards) { if (card.kind === "food") { for (const { dish, count } of card.sides) { stock[dish]! += count; } } }
	return stock;
}
export function tally(orders: readonly Pick<Order, "card" | "side">[], kitchen: readonly Card[]): Tally {
	const gulls = kitchen.flatMap(card => card.kind === "gull" ? [card.gull] : []);
	const stock = stockOf(kitchen);
	const ordered = [0, 0, 0, 0];
	const eaten: number[] = [];
	orders.forEach(function (order, index) {
		const portion = portionOf(order);
		if (isEaten(portion, gulls)) { eaten.push(index); }
		else { ordered[portion.dish]! += portion.count; }
	});
	return { ordered, stock, eaten, short: DISHES.filter(dish => ordered[dish]! > stock[dish]!) };
}
