import type { CSSProperties } from "react";
import type { Drink } from "@viela/protocol";

interface DrinkColours { readonly light: string; readonly dark: string; readonly foam: string; readonly spirit?: true; readonly lemon?: true }

/** The colours of each drink; every one stays visible on the dark lanes. Beers wear a head of foam; spirits only a thin bright surface. */
export const DRINK_COLOURS: Readonly<Record<Drink, DrinkColours>> = {
	lager: { light: "rgb(240 170 52 / 0.55)", dark: "rgb(196 112 22 / 0.72)", foam: "#fff3dc" },
	tumma: { light: "rgb(184 96 34 / 0.72)", dark: "rgb(122 54 16 / 0.86)", foam: "#f3dfbf" },
	punainen: { light: "rgb(212 82 44 / 0.66)", dark: "rgb(150 36 22 / 0.82)", foam: "#f8e4cf" },
	siideri: { light: "rgb(238 224 112 / 0.58)", dark: "rgb(196 166 38 / 0.72)", foam: "#f7f5d8" },
	lonkero: { light: "rgb(250 210 172 / 0.6)", dark: "rgb(226 146 116 / 0.72)", foam: "#fff6ee" },
	stout: { light: "rgb(84 44 22 / 0.9)", dark: "rgb(30 15 8 / 0.94)", foam: "#e9d3b0" },
	// Gin and vodka are equally clear: the lane shows through under a bright surface line, and a lemon wheel tells gin apart.
	gin: { light: "rgb(226 244 255 / 0.1)", dark: "rgb(160 206 236 / 0.22)", foam: "#f4faff", spirit: true, lemon: true },
	vodka: { light: "rgb(226 244 255 / 0.1)", dark: "rgb(160 206 236 / 0.22)", foam: "#f4faff", spirit: true },
	viski: { light: "rgb(214 122 36 / 0.7)", dark: "rgb(146 64 14 / 0.86)", foam: "#f3c784", spirit: true }
} as const;

/** The CSS variables that pour `drink` into `.pub__beer` and the drink swatches. */
export function drinkVariables(drink: Drink): CSSProperties {
	const colours = DRINK_COLOURS[drink];
	return { "--beer-light": colours.light, "--beer-dark": colours.dark, "--foam": colours.foam, "--foam-height": colours.spirit ? "2px" : "7px", "--lemon": colours.lemon ? 1 : 0,
		// Spirits are still: no rising bubbles.
		...(colours.spirit ? { "--bubble": "transparent" } : {}) } as CSSProperties;
}
