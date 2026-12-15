import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copyGameFiles, gameFile, publicFolders } from "./game-files";

let root = "";
beforeEach(function () {
	root = mkdtempSync(join(tmpdir(), "game-files-"));
	for (const id of ["cards", "coins"]) {
		mkdirSync(join(root, id, "public", "audio"), { recursive: true });
		writeFileSync(join(root, id, "public", "audio", "turn.mp3"), id);
		writeFileSync(join(root, id, "secret.txt"), "not public");
	}
	mkdirSync(join(root, "no-files"));
});
afterEach(function () { rmSync(root, { recursive: true, force: true }); });

describe("game files", function () {
	it("keeps the same file name of two games apart", function () {
		const folders = publicFolders(root);
		expect([...folders.keys()]).toEqual(["cards", "coins"]);
		expect(readFileSync(gameFile(folders, "/games/cards/audio/turn.mp3")!, "utf8")).toBe("cards");
		expect(readFileSync(gameFile(folders, "/games/coins/audio/turn.mp3?v=1")!, "utf8")).toBe("coins");
	});
	it("serves nothing but files in a game's public folder", function () {
		const folders = publicFolders(root);
		for (const address of ["/games/cards/../secret.txt", "/games/cards/%2e%2e/secret.txt", "/games/cards/..%2Fsecret.txt", "/games/cards/audio", "/games/cards/", "/games/dice/audio/turn.mp3", "/games/cards/%E0%A4%A", "/audio/turn.mp3"]) {
			expect(gameFile(folders, address), address).toBeNull();
		}
	});
	it("copies every game's files into the build", function () {
		const out = join(root, "dist");
		copyGameFiles(publicFolders(root), out);
		expect(readFileSync(join(out, "games/coins/audio/turn.mp3"), "utf8")).toBe("coins");
		expect(existsSync(join(out, "games/coins/secret.txt"))).toBe(false);
	});
});
