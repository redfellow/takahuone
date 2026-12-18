/** Shared steps for the browser specs: rooms, seats, forced dice and turns. */
import { expect, type APIRequestContext, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";

export async function createRoom(request: APIRequestContext): Promise<string> {
	const response = await request.post("/api/rooms", { data: { gameId: "snagari" } });
	expect(response.ok()).toBe(true);
	return (await response.json() as { id: string }).id;
}
const opened: BrowserContext[] = [];
/** Closes every window that `join` has opened. */
export async function closeAll(): Promise<void> { await Promise.all(opened.splice(0).map(context => context.close())); }
export async function join(browser: Browser, roomId: string, name: string, options: BrowserContextOptions = {}, tutorial = false): Promise<Page> {
	const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, reducedMotion: "reduce", ...options });
	opened.push(context);
	if (!tutorial) { await context.addInitScript(() => localStorage.setItem("snagari:tutorial", "false")); }
	const page = await context.newPage();
	await page.goto(`/r/${roomId}`);
	await page.getByLabel("Millä nimellä teet yövuoron?").fill(name);
	await page.getByRole("button", { name: "Astu luukulle" }).click();
	await expect(page.locator(".lobby")).toBeVisible();
	return page;
}
export async function addComputers(page: Page, count: number): Promise<void> {
	const seated = await page.locator(".lobby__main > .lobby__players .lobby-player").count();
	for (let added = 1; added <= count; added++) {
		await page.getByRole("button", { name: "Lisää tietokonemyyjä" }).click();
		await expect(page.locator(".lobby__main > .lobby__players .lobby-player")).toHaveCount(seated + added);
	}
}
export async function startGame(pages: readonly Page[]): Promise<void> {
	for (const page of pages) { await page.getByRole("button", { name: "Olen valmis" }).click(); }
	for (const page of pages) { await expect(page.locator(".grill")).toBeVisible(); }
}
/** The page whose player can act now. */
export async function activeOf(pages: readonly Page[]): Promise<Page> {
	let index = -1;
	await expect.poll(async function () {
		const counts = await Promise.all(pages.map(page => page.locator(".turn--mine .turn__choices .button:enabled").count()));
		index = counts.findIndex(count => count > 0);
		return index;
	}, { timeout: 15000 }).toBeGreaterThanOrEqual(0);
	return pages[index]!;
}
/** Puts cards on top of the next deck: first the players' cards by seat, then with two players the open one, then the draws. See `CARDS` for the ids. Before a match it also fixes the menu and makes the first seat start. */
export async function forceCards(request: APIRequestContext, roomId: string, cards: readonly number[], match = false): Promise<void> {
	expect((await request.post("/api/test/snagari-cards", { data: { roomId, cards, match } })).ok()).toBe(true);
}
