import { cpSync, createReadStream, existsSync, readdirSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import type { Plugin } from "vite";

const TYPES: Readonly<Record<string, string>> = {
	".avif": "image/avif", ".gif": "image/gif", ".jpg": "image/jpeg", ".json": "application/json", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".png": "image/png",
	".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".wav": "audio/wav", ".webp": "image/webp", ".woff2": "font/woff2"
};

/** The `public` folder of each game under `gamesRoot`, by the game's folder name. */
export function publicFolders(gamesRoot: string): Map<string, string> {
	const folders = readdirSync(gamesRoot).map(id => [id, join(gamesRoot, id, "public")] as const);
	return new Map(folders.filter(([, folder]) => existsSync(folder)));
}

/** The file that the address `/games/<id>/<path>` stands for, or null when there is none. Never reaches outside the game's `public` folder. */
export function gameFile(folders: ReadonlyMap<string, string>, address: string): string | null {
	const [, id, path] = /^\/games\/([^/]+)\/([^?#]+)/.exec(address) ?? [];
	const folder = id === undefined ? undefined : folders.get(id);
	if (!folder || !path) { return null; }
	let file: string;
	try { file = resolve(folder, decodeURIComponent(path)); }
	catch { return null; }
	return file.startsWith(folder + sep) && statSync(file, { throwIfNoEntry: false })?.isFile() ? file : null;
}

/** Copies each game's files to the address it uses, inside the built web app. */
export function copyGameFiles(folders: ReadonlyMap<string, string>, outDir: string): void {
	for (const [id, folder] of folders) { cpSync(folder, join(outDir, "games", id), { recursive: true, filter: source => !source.endsWith(".DS_Store") }); }
}

/** Serves each game's `public` folder under `/games/<id>/` in development and copies it into the build. */
export function gameFiles(gamesRoot: string): Plugin {
	const folders = publicFolders(resolve(gamesRoot));
	let outDir = "";
	return {
		name: "takahuone-game-files",
		configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
		configureServer(server) {
			server.middlewares.use(function (request, response, next) {
				const file = gameFile(folders, request.url ?? "");
				if (!file) {
					if (!request.url?.startsWith("/games/")) { next(); return; }
					response.statusCode = 404; response.end(); return;
				}
				response.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
				response.setHeader("Content-Length", statSync(file).size);
				response.setHeader("Cache-Control", "no-cache");
				if (request.method === "HEAD") { response.end(); return; }
				createReadStream(file).on("error", next).pipe(response);
			});
		},
		writeBundle() { copyGameFiles(folders, outDir); }
	};
}
