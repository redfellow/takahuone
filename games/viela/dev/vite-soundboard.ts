import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const page = fileURLToPath(new URL("./soundboard.html", import.meta.url));
const script = fileURLToPath(new URL("./soundboard.tsx", import.meta.url));
const soundConfig = fileURLToPath(new URL("../src/web/effects/sound-config.json", import.meta.url));

/** Dev-only: serves the soundboard at /games/viela/soundboard.html, which keeps a chosen sound by writing the game's sound config. */
export function vielaSoundboard(): Plugin {
	return {
		name: "viela-soundboard",
		apply: "serve",
		configureServer(server) {
			server.middlewares.use("/games/viela/soundboard.html", function (_request, response, next) {
				const html = readFileSync(page, "utf8").replace("./soundboard.tsx", `/@fs${script}`);
				server.transformIndexHtml("/games/viela/soundboard.html", html).then(function (result) {
					response.setHeader("Content-Type", "text/html; charset=utf-8");
					response.end(result);
				}, next);
			});
			server.middlewares.use("/__soundboard/config", function (request, response) {
				if (request.method !== "POST") { response.statusCode = 405; response.end(); return; }
				let body = "";
				request.on("data", function (chunk) { body += String(chunk); });
				request.on("end", function () {
					const config = JSON.parse(body) as Record<string, { source: string; params: Record<string, number> }>;
					const lines = Object.entries(config).map(([name, choice]) => `\t${JSON.stringify(name)}: ${JSON.stringify(choice).replaceAll(",", ", ").replaceAll(":", ": ").replaceAll("{", "{ ").replaceAll("}", " }")}`);
					writeFileSync(soundConfig, `{\n${lines.join(",\n")}\n}\n`);
					response.end("ok");
				});
			});
		}
	};
}
