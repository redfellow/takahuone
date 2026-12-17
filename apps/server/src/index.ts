import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRuntime } from "@takahuone/kit/server";
import { GAMES } from "./games";
import { optionalNumber } from "./settings";

const root = fileURLToPath(new URL("../../../", import.meta.url));
process.chdir(root);
const testHooks = process.env.TAKAHUONE_TEST_DICE === "1";
if (testHooks && process.env.NODE_ENV === "production") { console.warn("takahuone: TAKAHUONE_TEST_DICE is ignored in production"); }
const runtime = await createRuntime(process.env.TAKAHUONE_DB ?? resolve(root, "data/takahuone.sqlite"), GAMES, {
	accounts: { googleClientId: process.env.TAKAHUONE_GOOGLE_CLIENT_ID },
	countdownMs: Number(process.env.TAKAHUONE_COUNTDOWN_MS ?? "5000"),
	computerDelayMs: optionalNumber(process.env.TAKAHUONE_COMPUTER_DELAY_MS),
	testHooks,
	webRoot: resolve(root, "apps/web/dist")
});
const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3002);
await runtime.app.listen({ port, host });
console.log(`takahuone: listening on ${host}:${port}`);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.once(signal, async function () { await runtime.close(); process.exit(0); });
}
