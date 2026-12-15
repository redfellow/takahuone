/** Shared steps for the browser specs: rooms, seats, forced dice and turns. */
import { expect, type APIRequestContext, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";

export async function createRoom(request: APIRequestContext): Promise<string> {
	const response = await request.post("/api/rooms", { data: { gameId: "viela" } });
	expect(response.ok()).toBe(true);
	return (await response.json() as { id: string }).id;
}
/** Full motion, for specs that assert animation; other contexts reduce motion so the dice throw does not slow them down. */
export const MOTION: BrowserContextOptions = { reducedMotion: "no-preference" };
export async function join(browser: Browser, roomId: string, name: string, viewport = { width: 1280, height: 800 }, options: BrowserContextOptions = {}): Promise<{ context: BrowserContext; page: Page }> {
	const context = await browser.newContext({ viewport, reducedMotion: "reduce", ...options });
	const page = await context.newPage();
	await page.goto(`/r/${roomId}`);
	await page.getByLabel("Millä nimellä tilaat?").fill(name);
	await page.getByRole("button", { name: "Liity seuraan" }).click();
	await expect(page.locator(".lobby, .table")).toBeVisible();
	return { context, page };
}
export async function startGame(pages: Page[]): Promise<void> {
	for (const page of pages) { await page.getByRole("button", { name: "Olen valmis" }).click(); }
	for (const page of pages) { await expect(page.locator(".board")).toBeVisible(); }
}
export async function activeOf(pages: Page[]): Promise<Page> {
	await expect.poll(async function () {
		const counts = await Promise.all(pages.map(page => page.locator(".table--my-turn").count()));
		return counts.indexOf(1);
	}).toBeGreaterThanOrEqual(0);
	for (const page of pages) { if (await page.locator(".table--my-turn").count()) { return page; } }
	throw new Error("No active player");
}
export async function rollWith(request: APIRequestContext, page: Page, roomId: string, dice: number[], label: "Tilaa kalja" | "Vielä yhdet!"): Promise<void> {
	expect((await request.post("/api/test/dice", { data: { roomId, dice } })).ok()).toBe(true);
	await page.getByRole("button", { name: label, exact: true }).click();
}
export async function choose(page: Page, label: string): Promise<void> {
	// Options take clicks a moment after the roll, so a double-click on the roll button cannot pick one.
	await expect(page.locator(".options--armed")).toBeVisible();
	// Pairings that lead to the same move each keep their box, so a label can appear up to three times; any of them makes the move.
	await page.getByRole("button", { name: new RegExp(`^${label}:`) }).first().click();
	await expect(page.getByRole("button", { name: "Taksi!", exact: true })).toBeVisible();
}
/** Plays rolls in one turn: each step forces the dice and picks the labelled option. */
export async function playTurn(request: APIRequestContext, page: Page, roomId: string, steps: [number[], string][]): Promise<void> {
	for (const [index, [dice, option]] of steps.entries()) {
		await rollWith(request, page, roomId, dice, index === 0 ? "Tilaa kalja" : "Vielä yhdet!");
		await choose(page, option);
	}
}
