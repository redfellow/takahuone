import type { Dish, FoodId } from "../rules/cards";
import type { GameEvent } from "../rules/index";
import { FI } from "./strings.fi";

/** What happened, as a line for the journal and the caption. */
export function describe(event: GameEvent, menu: readonly FoodId[], nameOf: (seatId: string) => string): string {
	function portion({ dish, count }: { dish: Dish; count: number }): string { return FI.portion(menu[dish]!, count); }
	switch (event.type) {
		case "round": return FI.events.round(event.round, nameOf(event.seatId));
		case "order": return FI.events.order(nameOf(event.seatId), portion(event));
		case "gull": return event.turned ? FI.events.turned(nameOf(event.seatId), FI.gulls[event.gull].name, portion(event.turned.from), portion(event.turned.to)) : FI.events.gull(nameOf(event.seatId), FI.gulls[event.gull].name);
		case "bell": return FI.events.bell(nameOf(event.seatId), nameOf(event.scoldedId), event.points);
		case "skip": return FI.events.skip(nameOf(event.seatId));
		case "removed": return FI.events.removed(nameOf(event.seatId));
		case "redeal": return FI.events.redeal;
		case "end": return FI.events.end;
	}
}
