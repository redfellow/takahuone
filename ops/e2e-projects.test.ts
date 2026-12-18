import { describe, expect, it } from "vitest";
import { affectedProjects, GAMES, HUB, SITE } from "./e2e-projects";

const games = ["kaamoskuume", "roachlike", "viela"];

describe("the browser tests a change needs", function () {
	it("knows the hosted games", function () { expect(GAMES).toEqual(expect.arrayContaining(games)); });
	it("runs a changed game and the hub, but not the other games", function () {
		expect(affectedProjects(["games/viela/src/web/Table.tsx"], games)).toEqual([HUB, "viela"]);
		expect(affectedProjects(["games/viela/src/server.ts", "games/roachlike/public/heads/laura.jpg"], games)).toEqual([HUB, "roachlike", "viela"]);
	});
	it("runs everything when something shared has changed", function () {
		for (const file of ["packages/kit/src/web/Lobby.tsx", "apps/server/src/index.ts", "package-lock.json", "playwright.config.ts", "games/new-game/src/server.ts"]) {
			expect(affectedProjects([file, "games/viela/src/server.ts"], games)).toEqual([HUB, ...games]);
		}
	});
	it("runs only the hub for the hub's own tests", function () { expect(affectedProjects(["apps/web/tests/e2e/landing.spec.ts"], games)).toEqual([HUB]); });
	it("runs the showcase page's tests only when the page has changed", function () {
		expect(affectedProjects(["site/public/index.html"], games)).toEqual([SITE]);
		expect(affectedProjects(["site/public/index.html", "games/viela/src/server.ts"], games)).toEqual([HUB, "viela", SITE]);
	});
	it("runs nothing for texts, requirements and unit tests", function () {
		expect(affectedProjects(["README.md", "openspec/specs/viela/game-rules/spec.md", "games/viela/docs/notes.html", "packages/kit/src/web/lessons.test.ts"], games)).toEqual([]);
	});
});
