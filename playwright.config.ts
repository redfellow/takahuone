import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "tests/e2e",
	timeout: 60000,
	workers: 1,
	use: { baseURL: "http://127.0.0.1:5184", channel: "chrome", trace: "retain-on-failure" },
	webServer: { command: "npm run dev", url: "http://127.0.0.1:5184", reuseExistingServer: false, env: { PORT: "3012", VIELA_WEB_PORT: "5184", VIELA_DB: join(tmpdir(), `viela-e2e-${randomUUID()}.sqlite`), VIELA_COUNTDOWN_MS: "50", VIELA_TEST_DICE: "1" } }
});
