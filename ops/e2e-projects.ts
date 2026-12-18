// The browser tests' projects, and which of them a set of changed files can affect.
import { readdirSync } from "node:fs";

/** The project for the front page and for changing games. It opens every game, so a change to any of them can break it. */
export const HUB = "hub";
/** The project for the showcase page, which shares nothing with the app. */
export const SITE = "site";
export const GAMES: readonly string[] = readdirSync(new URL("../games", import.meta.url), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

/** Files that no browser test sees: texts for people, requirements and unit tests. */
function unseen(file: string): boolean {
	return /\.(md|test\.ts)$/.test(file) || /^(openspec|\.github|\.claude)\//.test(file) || /^games\/[^/]+\/docs\//.test(file);
}
/** Games never import each other, so a game's own files concern only that game and the hub. Anything else can affect them all. */
export function affectedProjects(files: readonly string[], games: readonly string[] = GAMES): string[] {
	const seen = files.filter(file => !unseen(file));
	const changed = seen.filter(file => !file.startsWith("site/"));
	const site = changed.length < seen.length ? [SITE] : [];
	const owners = changed.map(file => games.find(game => file.startsWith(`games/${game}/`)) ?? (file.startsWith("apps/web/tests/e2e/") ? HUB : null));
	if (owners.includes(null)) { return [HUB, ...games, ...site]; }
	return changed.length === 0 ? site : [HUB, ...games.filter(game => owners.includes(game)), ...site];
}
