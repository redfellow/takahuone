import { createReadStream, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";

const PUBLIC = fileURLToPath(new URL("../public", import.meta.url));
/** GitHub Pages serves the page under the repository's name, so an address that starts from the root must fail here too. */
const PREFIX = "/takahuone/";
const GAMES = ["Vielä yhdet", "Örkkipokka", "Kaamoskuume"] as const;
/** Long enough for a clip that should stay still to have started. */
const STILL_MS = 500;
const TYPES: Readonly<Record<string, string>> = {
	".css": "text/css; charset=utf-8",
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".mp4": "video/mp4",
	".svg": "image/svg+xml",
	".webp": "image/webp",
	".woff2": "font/woff2",
	".yaml": "text/yaml; charset=utf-8"
};

let server: Server;
let address: string;

/** Answers with one file of the page, or the part of it that a video player asks for. */
function serveFile(request: IncomingMessage, response: ServerResponse): void {
	const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
	const file = join(PUBLIC, path.slice(PREFIX.length) || "index.html");
	const stats = path.startsWith(PREFIX) && file.startsWith(PUBLIC + sep) ? statSync(file, { throwIfNoEntry: false }) : undefined;
	if (!stats?.isFile()) {
		response.writeHead(404).end();
		return;
	}
	const headers = { "Accept-Ranges": "bytes", "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" };
	const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
	if (!range) {
		response.writeHead(200, { ...headers, "Content-Length": stats.size });
		createReadStream(file).pipe(response);
		return;
	}
	const start = Number(range[1]);
	const end = Math.min(range[2] ? Number(range[2]) : stats.size - 1, stats.size - 1);
	if (start > end) {
		response.writeHead(416, { "Content-Range": `bytes */${stats.size}` }).end();
		return;
	}
	response.writeHead(206, { ...headers, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${stats.size}` });
	createReadStream(file, { start, end }).pipe(response);
}

function clipOf(page: Page, game: string): Locator {
	return page.locator(".game").filter({ has: page.getByRole("heading", { name: game, exact: true }) }).locator("video");
}

function clipButton(page: Page, action: "Toista" | "Pysäytä", game: string): Locator {
	return page.getByRole("button", { name: `${action} video: ${game}`, exact: true });
}

async function bringToView(element: Locator): Promise<void> {
	await element.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
}

async function expectPlaying(clip: Locator): Promise<void> {
	await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => !video.paused && video.currentTime > 0), { message: "The clip plays", timeout: 15000 }).toBe(true);
}

async function expectStill(page: Page, clip: Locator): Promise<void> {
	await bringToView(clip);
	await expect(clip).toBeInViewport({ ratio: 0.5 });
	const before = await clip.evaluate((video: HTMLVideoElement) => video.currentTime);
	await page.waitForTimeout(STILL_MS);
	expect(await clip.evaluate((video: HTMLVideoElement) => ({ paused: video.paused, time: video.currentTime }))).toEqual({ paused: true, time: before });
}

/** Scrolls like a reader, so that everything which loads late gets its turn. */
async function scrollToEnd(page: Page): Promise<void> {
	await expect.poll(async function () {
		await page.mouse.wheel(0, 400);
		return page.evaluate(() => Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight);
	}, { intervals: [100], timeout: 30000 }).toBe(true);
	await page.waitForLoadState("networkidle");
}

test.beforeAll(async function () {
	server = createServer(serveFile);
	await new Promise<void>(function (resolve, reject) {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolve);
	});
	address = `http://127.0.0.1:${(server.address() as AddressInfo).port}${PREFIX}`;
});

test.afterAll(async function () {
	server.closeAllConnections();
	await new Promise<void>(function (resolve) { server.close(() => resolve()); });
});

test("every local file the page refers to loads", async function ({ page }) {
	await page.goto(address);
	const references = await page.locator("[src], [poster], [href], [srcset]").evaluateAll(elements => elements.flatMap(element => [
		element.getAttribute("src"),
		element.getAttribute("poster"),
		element.getAttribute("href"),
		...(element.getAttribute("srcset")?.split(",").map(candidate => candidate.trim().split(/\s+/)[0] ?? "") ?? [])
	]).filter(value => value !== null));
	const files = [...new Set(references.filter(reference => !reference.startsWith("#")).map(reference => new URL(reference, address)).filter(url => url.origin === new URL(address).origin).map(String))];
	expect(files).toEqual(expect.arrayContaining(["style.css", "page.js", "compose.yaml"].map(file => `${address}${file}`)));
	expect(files.filter(file => file.endsWith(".mp4"))).toHaveLength(GAMES.length);

	const missing: string[] = [];
	for (const file of files) {
		const response = await page.request.get(file);
		if (!response.ok() || (await response.body()).length === 0) { missing.push(file.replace(address, "")); }
	}
	expect(missing).toEqual([]);
});

test("scrolling to the end asks nothing from elsewhere and sets no cookies", async function ({ page }) {
	const origin = new URL(address).origin;
	const elsewhere: string[] = [];
	const failed: string[] = [];
	page.on("request", function (request) {
		const url = new URL(request.url());
		if (url.protocol.startsWith("http") && url.origin !== origin) { elsewhere.push(url.href); }
	});
	page.on("response", function (response) {
		if (response.status() >= 400) { failed.push(response.url().replace(address, "")); }
	});
	await page.goto(address);
	await scrollToEnd(page);
	expect(elsewhere).toEqual([]);
	expect(await page.context().cookies()).toEqual([]);
	// Catches files named in the stylesheet, such as fonts, which the HTML does not show.
	expect(failed).toEqual([]);
});

test("the page does not scroll sideways on a narrow phone", async function ({ page }) {
	await page.setViewportSize({ width: 360, height: 740 });
	await page.goto(address);
	await scrollToEnd(page);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("with reduced motion a clip plays only when asked", async function ({ page }) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(address);
	for (const game of GAMES) {
		const clip = clipOf(page, game);
		await expectStill(page, clip);
		await clipButton(page, "Toista", game).click();
		await expectPlaying(clip);
		await clipButton(page, "Pysäytä", game).click();
		await expectStill(page, clip);
	}
});

test("a clip in view plays, and a paused one stays paused", async function ({ page }) {
	await page.goto(address);
	for (const game of GAMES) {
		const clip = clipOf(page, game);
		await bringToView(clip);
		await expectPlaying(clip);
		await clipButton(page, "Pysäytä", game).click();
		await expectStill(page, clip);

		await bringToView(page.locator(".footer"));
		await expect(clip).not.toBeInViewport();
		await page.waitForTimeout(STILL_MS);
		await expectStill(page, clip);

		await clipButton(page, "Toista", game).click();
		await expectPlaying(clip);
	}
});

test("a clip scrolled past before it loads still plays on return", async function ({ page }) {
	let release = function (): void {};
	const held = new Promise<void>(function (resolve) { release = resolve; });
	await page.route("**/*.mp4", async function (route) {
		await held;
		await route.continue();
	});
	await page.goto(address);
	const clip = clipOf(page, GAMES[0]);
	await bringToView(clip);
	await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.paused)).toBe(false);
	await bringToView(page.locator(".footer"));
	await expect.poll(() => clip.evaluate((video: HTMLVideoElement) => video.paused)).toBe(true);
	release();
	await bringToView(clip);
	await expectPlaying(clip);
});

test("the compose file shown is the one to download", async function ({ page }) {
	await page.goto(address);
	expect(`${await page.locator("#compose").textContent()}\n`).toBe(readFileSync(join(PUBLIC, "compose.yaml"), "utf8"));
});

test("links within the page lead somewhere", async function ({ page }) {
	await page.goto(address);
	const targets = await page.locator("a[href^='#']").evaluateAll(links => links.map(link => link.getAttribute("href") ?? ""));
	expect(targets).toContain("#pystytys");
	for (const target of new Set(targets)) {
		await expect(page.locator(`[id="${target.slice(1)}"]`), target).toHaveCount(1);
		await page.locator(`a[href="${target}"]`).first().click();
		await expect(page.locator(`[id="${target.slice(1)}"]`), target).toBeInViewport();
	}
});
