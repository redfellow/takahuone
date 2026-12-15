import type { ReactElement } from "react";
import type { Drink } from "@viela/protocol";
import { drinkVariables } from "./drinks";

const GLASSES = {
	lager: "pint",
	tumma: "pint",
	punainen: "pint",
	siideri: "stemmed",
	lonkero: "highball",
	stout: "pint",
	gin: "highball",
	vodka: "shot",
	viski: "tumbler"
} as const satisfies Record<Drink, string>;

export function DrinkGlass({ drink }: { drink: Drink }): ReactElement {
	return <span className="drink-glass" data-glass={GLASSES[drink]} style={drinkVariables(drink)} aria-hidden="true" />;
}
