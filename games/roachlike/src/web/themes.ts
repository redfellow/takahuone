import { useEffect } from "react";
import { DEFAULT_THEME, LABELS, THEME_IDS, type Creature, type ThemeId, type ThemeRef } from "../rules/index";
import { asset } from "./assets";
import { FI } from "./strings.fi";

export interface ThemeDefinition {
	id: ThemeId;
	name: string;
	description: string;
	className: string;
	brand: { first: string; second: string; label: string; documentTitle: string };
	labels: Readonly<Record<Creature, string>>;
	images: Partial<Record<Creature, string>>;
	icons: Partial<Record<Creature, string>>;
	cardBack: string;
	threshold: (count: number) => string;
	matchingLoss: (count: number) => string;
	startHint: string;
	historyTitle: string;
	roundHistoryTitle: string;
	rulesFirst: string;
	rulesLoss: string;
	landingLede: string;
	cardSerial: string;
	cleanTable: string;
	rulesVisibility: string;
	achievementCopy: Readonly<Record<string, { title: string; copy: string }>>;
}

const gentlemanFiles: Readonly<Record<Creature, string>> = { torakka: "harvaaja", lepakko: "kiltti", karpanen: "tilasto", sammakko: "murre", rotta: "lurkki", skorpioni: "viilaaja", hamahakki: "nippeli", lude: "pamppu" };
function gentlemanArt(directory: "card-faces" | "card-icons"): Partial<Record<Creature, string>> {
	return Object.fromEntries(Object.entries(gentlemanFiles).map(([creature, file]) => [creature, asset(`themes/herrasmiespokeri/${directory}/${file}.png`)]));
}

const themes: Readonly<Record<ThemeId, ThemeDefinition>> = {
	orkkipokka: {
		...FI.themes.orkkipokka,
		id: "orkkipokka", className: "theme--orkkipokka",
		brand: { first: FI.brand.first, second: FI.brand.second, label: FI.brand.logoLabel, documentTitle: FI.credit.attributedTitle(FI.documentTitle) },
		labels: LABELS, images: {}, icons: {}, cardBack: FI.table.cardBack, threshold: FI.table.threshold, matchingLoss: FI.table.matchingLoss,
		startHint: FI.table.startHint, historyTitle: FI.history.title, roundHistoryTitle: FI.history.roundByRound,
		rulesFirst: FI.rules.steps[0], rulesLoss: FI.rules.steps[3], landingLede: FI.landing.lede, cardSerial: FI.landing.cardSerial,
		cleanTable: FI.table.cleanTable, rulesVisibility: FI.rules.visibility, achievementCopy: {},
	},
	herrasmiespokeri: {
		...FI.themes.herrasmiespokeri,
		id: "herrasmiespokeri", className: "theme--herrasmiespokeri",
		brand: { ...FI.themes.herrasmiespokeri.brand, documentTitle: FI.credit.attributedTitle(FI.themes.herrasmiespokeri.brand.documentTitle) },
		images: gentlemanArt("card-faces"), icons: gentlemanArt("card-icons"),
	},
};

export function themeFor(reference: ThemeRef | ThemeId | undefined): ThemeDefinition {
	const id = typeof reference === "string" ? reference : reference?.id;
	return id && Object.hasOwn(themes, id) ? themes[id] : themes[DEFAULT_THEME.id];
}

export function themeFromAppearance(appearance: unknown): ThemeDefinition {
	if (typeof appearance !== "object" || !appearance || !("theme" in appearance)) { return themeFor(undefined); }
	const { theme } = appearance;
	if (typeof theme !== "object" || !theme || !("id" in theme)) { return themeFor(undefined); }
	return themeFor(THEME_IDS.find(id => id === theme.id));
}

export function useThemeDocument(theme: ThemeDefinition): void {
	useEffect(function () { document.title = theme.brand.documentTitle; }, [theme]);
	useEffect(function () {
		const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
		if (!icon) { return; }
		const previous = icon.href;
		icon.href = asset("favicon.svg");
		return function () { icon.href = previous; };
	}, []);
}

export const AVAILABLE_THEMES = Object.values(themes);
