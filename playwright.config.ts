import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";
import { GAMES, HUB, SITE } from "./ops/e2e-projects.ts";

/** One project for the front page, one for the showcase page and one for each game: `npm run test:e2e -- --project viela` runs a single game. */
const projects = [{ name: HUB, testDir: "apps/web/tests/e2e" }, { name: SITE, testDir: "site/tests" }, ...GAMES.map(game => ({ name: game, testDir: `games/${game}/tests/e2e` }))];

const testDatabase = process.env.TAKAHUONE_E2E_DB ?? join(tmpdir(), `takahuone-e2e-${randomUUID()}.sqlite`);
process.env.TAKAHUONE_E2E_DB = testDatabase;

export default defineConfig({
	projects,
	timeout: 60000,
	// Spec files run side by side. They share a server, but every test has rooms of its own.
	workers: 4,
	use: { baseURL: "http://127.0.0.1:5184", channel: "chrome", trace: "retain-on-failure" },
	webServer: { command: "npm run dev", url: "http://127.0.0.1:5184", reuseExistingServer: false, env: { PORT: "3012", TAKAHUONE_WEB_PORT: "5184", TAKAHUONE_DB: testDatabase, TAKAHUONE_GOOGLE_CLIENT_ID: "playwright-test-client", TAKAHUONE_COUNTDOWN_MS: "50", TAKAHUONE_COMPUTER_DELAY_MS: "40", TAKAHUONE_TEST_DICE: "1" } }
});
