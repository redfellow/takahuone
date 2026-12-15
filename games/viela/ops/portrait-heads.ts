/** Cuts each character's head out of its painting into a small square for the coasters, so a phone downloads a few kilobytes per character instead of the whole painting. Uses macOS `sips`. */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { GENTLEMEN } from "../packages/protocol/src/index";
import { HEAD_CROPS, HEAD_SIZE, PAINTING_SIZE } from "../apps/web/src/portraits";

class PortraitError extends Error {}

const paintings = resolve("apps/web/public/coasters/portraits");
const heads = resolve("apps/web/public/coasters/heads");
mkdirSync(heads, { recursive: true });
const scratch = mkdtempSync(join(tmpdir(), "viela-heads-"));
try {
	for (const gentleman of GENTLEMEN) {
		// Härvääjä uses a separately illustrated coaster at small sizes.
		if (gentleman === "harvaaja") { continue; }
		const crop = HEAD_CROPS[gentleman];
		if (!crop) { throw new PortraitError(`${gentleman} has no head crop.`); }
		const [x, y, diameter] = crop;
		const side = Math.round(diameter * PAINTING_SIZE.width);
		const left = Math.round(x * PAINTING_SIZE.width - side / 2);
		const top = Math.round(y * PAINTING_SIZE.height - side / 2);
		if (left < 0 || top < 0 || left + side > PAINTING_SIZE.width || top + side > PAINTING_SIZE.height) {
			throw new PortraitError(`${gentleman}'s head crop reaches past the painting's edge.`);
		}
		const cut = join(scratch, `${gentleman}.jpg`);
		execFileSync("sips", ["--cropOffset", `${top}`, `${left}`, "-c", `${side}`, `${side}`, join(paintings, `${gentleman}.jpg`), "--out", cut], { stdio: "ignore" });
		execFileSync("sips", ["-z", `${HEAD_SIZE}`, `${HEAD_SIZE}`, "-s", "format", "jpeg", "-s", "formatOptions", "82", cut, "--out", join(heads, `${gentleman}.jpg`)], { stdio: "ignore" });
		console.log(`${gentleman}: ${side} px head from (${left}, ${top})`);
	}
}
finally { rmSync(scratch, { recursive: true, force: true }); }
