/** Shared steps for the browser specs: rooms, seats, forced dice and turns. */
import { expect, type APIRequestContext, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from "@playwright/test";

export async function createRoom(request: APIRequestContext): Promise<string> {
	const response = await request.post("/api/rooms", { data: { gameId: "viela" } });
	expect(response.ok()).toBe(true);
	return (await response.json() as { id: string }).id;
}
/** Full motion, for specs that assert animation; other contexts reduce motion so the dice throw does not slow them down. */
export const MOTION: BrowserContextOptions = { reducedMotion: "no-preference" };
/** What the real table does for a player and most specs leave out: the tutorial, and throwing the first dice of a turn. */
export interface Help { tutorial?: boolean; firstRoll?: boolean }
type HeldWindow = Window & { heldRoll?: (() => void) | undefined };
/** Runs in the page: keeps the table's first roll of each turn until `firstRoll` lets it go, so that a spec can force the dice before it. */
function holdFirstRolls(): void {
	const held = -1;
	const start = window.setTimeout.bind(window);
	const stop = window.clearTimeout.bind(window);
	window.setTimeout = function (handler: TimerHandler, ms?: number, ...values: unknown[]): number {
		if (typeof handler !== "function" || handler.name !== "rollFirst") { return start(handler, ms, ...values); }
		(window as HeldWindow).heldRoll = handler as () => void;
		return held;
	} as typeof window.setTimeout;
	window.clearTimeout = function (timer?: number): void {
		if (timer === held) { (window as HeldWindow).heldRoll = undefined; }
		else { stop(timer); }
	} as typeof window.clearTimeout;
}
export async function join(browser: Browser, roomId: string, name: string, viewport = { width: 1280, height: 800 }, options: BrowserContextOptions = {}, help: Help = {}): Promise<{ context: BrowserContext; page: Page }> {
	const context = await browser.newContext({ viewport, reducedMotion: "reduce", ...options });
	if (!help.tutorial) { await context.addInitScript(() => localStorage.setItem("viela:tutorial", "false")); }
	if (!help.firstRoll) { await context.addInitScript(holdFirstRolls); }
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
export async function forceDice(request: APIRequestContext, roomId: string, dice: number[]): Promise<void> {
	expect((await request.post("/api/test/dice", { data: { roomId, dice } })).ok()).toBe(true);
}
/** Lets the table throw the first dice of the page's turn. */
export async function firstRoll(page: Page): Promise<void> {
	await page.waitForFunction(() => (window as HeldWindow).heldRoll !== undefined);
	await page.evaluate(() => (window as HeldWindow).heldRoll!());
}
export async function rollWith(request: APIRequestContext, page: Page, roomId: string, dice: number[], roll: "first" | "Vielä yhdet!"): Promise<void> {
	await forceDice(request, roomId, dice);
	if (roll === "first") { await firstRoll(page); }
	else { await page.getByRole("button", { name: roll, exact: true }).click(); }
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
		await rollWith(request, page, roomId, dice, index === 0 ? "first" : "Vielä yhdet!");
		await choose(page, option);
	}
}
