import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const packageInfo = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
const apiPort = process.env.PORT ?? "3002";

export default defineConfig({
	plugins: [react()],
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
