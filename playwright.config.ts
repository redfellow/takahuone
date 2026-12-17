import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: ".",
	testMatch: ["**/games/*/tests/e2e/**/*.spec.ts", "**/apps/web/tests/e2e/**/*.spec.ts", "**/site/tests/**/*.spec.ts"],
	timeout: 60000,
	workers: 1,
	use: { baseURL: "http://127.0.0.1:5184", channel: "chrome", trace: "retain-on-failure" },
	webServer: { command: "npm run dev", url: "http://127.0.0.1:5184", reuseExistingServer: false, env: { PORT: "3012", TAKAHUONE_WEB_PORT: "5184", TAKAHUONE_DB: join(tmpdir(), `takahuone-e2e-${randomUUID()}.sqlite`), TAKAHUONE_COUNTDOWN_MS: "50", TAKAHUONE_COMPUTER_DELAY_MS: "40", TAKAHUONE_TEST_DICE: "1" } }
});
