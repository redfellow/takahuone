import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { vielaSoundboard } from "@takahuone/viela/soundboard";
import { gameFiles } from "./game-files.ts";

const packageInfo = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
const apiPort = process.env.PORT ?? "3002";

export default defineConfig({
	plugins: [react(), vielaSoundboard(), gameFiles(fileURLToPath(new URL("../../games", import.meta.url)))],
	define: { __APP_VERSION__: JSON.stringify(packageInfo.version) },
	server: {
		port: Number(process.env.TAKAHUONE_WEB_PORT ?? "5174"),
		strictPort: true,
		proxy: {
			"/socket.io": { target: `http://127.0.0.1:${apiPort}`, ws: true, changeOrigin: false },
			"/api": { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false }
		}
	}
});
