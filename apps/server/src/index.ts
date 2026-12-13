import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRuntime } from "./rooms";

const root = fileURLToPath(new URL("../../../", import.meta.url));
process.chdir(root);
const testDice = process.env.VIELA_TEST_DICE === "1";
if (testDice && process.env.NODE_ENV === "production") { console.warn("viela-yhdet: VIELA_TEST_DICE is ignored in production"); }
const runtime = await createRuntime(process.env.VIELA_DB ?? resolve(root, "data/viela-yhdet.sqlite"), {
	countdownMs: Number(process.env.VIELA_COUNTDOWN_MS ?? "5000"),
	testDice
});
const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 3002);
await runtime.app.listen({ port, host });
console.log(`viela-yhdet: listening on ${host}:${port}`);
for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.once(signal, async function () { await runtime.close(); process.exit(0); });
}
