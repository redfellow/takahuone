/** Shared steps for the browser specs: rooms, seats and turns. */
import { expect, type APIRequestContext, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";

export const PHONE: BrowserContextOptions = { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true };

export async function createRoom(request: APIRequestContext): Promise<string> {
	const response = await request.post("/api/rooms", { data: { gameId: "sauna" } });
	expect(response.ok()).toBe(true);
	return (await response.json() as { id: string }).id;
}
const opened: BrowserContext[] = [];
export async function closeAll(): Promise<void> { await Promise.all(opened.splice(0).map(context => context.close())); }
export async function join(browser: Browser, roomId: string, name: string, options: BrowserContextOptions = {}, tutorial = false): Promise<Page> {
	const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, reducedMotion: "reduce", ...options });
	opened.push(context);
	if (!tutorial) { await context.addInitScript(() => localStorage.setItem("sauna:tutorial", "false")); }
	const page = await context.newPage();
	await page.goto(`/r/${roomId}`);
	await page.getByLabel("Millä nimellä saunot?").fill(name);
	await page.getByRole("button", { name: "Astu saunaan" }).click();
	await expect(page.locator(".lobby, .bath")).toBeVisible();
	return page;
}
export async function startGame(pages: readonly Page[]): Promise<void> {
	for (const page of pages) { await page.getByRole("button", { name: "Olen valmis" }).click(); }
	for (const page of pages) { await expect(page.locator(".bath")).toBeVisible(); }
}
/** The page whose turn it is. */
export async function activeOf(pages: readonly Page[]): Promise<Page> {
	let index = -1;
	await expect.poll(async function () {
		const counts = await Promise.all(pages.map(page => page.locator(".claim").count()));
		index = counts.findIndex(count => count > 0);
		return index;
	}, { timeout: 15000 }).toBeGreaterThanOrEqual(0);
	return pages[index]!;
}
/** Plays the first card of the hand with the lowest claim there is, true or not. */
export async function playCard(page: Page): Promise<void> {
	await page.locator(".hand__card").first().click();
	const suits = page.getByRole("group", { name: "Tuoksu" }).getByRole("button");
	if (await suits.count() > 0) { await suits.first().click(); }
	await page.getByRole("group", { name: "Määrä" }).getByRole("button").first().click();
	await page.getByRole("button", { name: /^Heitä ja väitä/ }).click();
}
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
	expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
