import { readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";

const packageInfo = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
const apiPort = process.env.PORT ?? "3002";

/** Dev-only: the soundboard (/soundboard.html) keeps a chosen sound by writing the game's sound config. */
function soundboard(): Plugin {
	return {
		name: "viela-soundboard",
		apply: "serve",
		configureServer(server) {
			server.middlewares.use("/__soundboard/config", function (request, response) {
				if (request.method !== "POST") { response.statusCode = 405; response.end(); return; }
				let body = "";
				request.on("data", function (chunk) { body += String(chunk); });
				request.on("end", function () {
					const config = JSON.parse(body) as Record<string, { source: string; params: Record<string, number> }>;
					const lines = Object.entries(config).map(([name, choice]) => `\t${JSON.stringify(name)}: ${JSON.stringify(choice).replaceAll(",", ", ").replaceAll(":", ": ").replaceAll("{", "{ ").replaceAll("}", " }")}`);
					writeFileSync(new URL("./src/effects/sound-config.json", import.meta.url), `{\n${lines.join(",\n")}\n}\n`);
					response.end("ok");
				});
			});
		}
	};
}

export default defineConfig({
	plugins: [react(), soundboard()],
	define: { __APP_VERSION__: JSON.stringify(packageInfo.version) },
	server: {
		port: Number(process.env.VIELA_WEB_PORT ?? "5174"),
		strictPort: true,
		proxy: {
			"/socket.io": { target: `http://127.0.0.1:${apiPort}`, ws: true },
			"/api": `http://127.0.0.1:${apiPort}`
		}
	}
});
