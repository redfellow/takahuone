// The player whose turn begins is called with a flash, in every game, and called again if they do not stir.
import { expect, test, type Browser, type Page } from "@playwright/test";

interface Calls { flashes: number; sounds: number; /** Animations in the flashes, of which reduced motion leaves none. */ moving: number }
/** Opens the room in a browser profile of its own and counts the calls there from the start. */
async function join(browser: Browser, roomId: string, gameId: string, name: string): Promise<Page> {
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
	const page = await context.newPage();
	await page.addLocatorHandler(page.getByRole("heading", { name: "Pieni peliohje" }), async function () { await page.getByRole("button", { name: /^Selvä/ }).click(); });
	await page.addInitScript(function (game) {
		localStorage.setItem(`${game}:tutorial`, "false");
		const calls = { flashes: 0, sounds: 0, moving: 0 };
		Object.assign(window, { calls });
		new MutationObserver(function (changes) {
			for (const node of changes.flatMap(change => [...change.addedNodes])) { if (node instanceof Element && node.classList.contains("turn-call")) { calls.flashes++; calls.moving += node.getAnimations({ subtree: true }).length; } }
		}).observe(document, { childList: true, subtree: true });
		const start = OscillatorNode.prototype.start;
		OscillatorNode.prototype.start = function (when) { calls.sounds++; start.call(this, when); };
	}, gameId);
	await page.goto(`/r/${roomId}`);
	await page.getByRole("textbox").fill(name);
	await page.getByRole("button", { name: /^(Liity|Astu)/ }).click();
	await expect(page.locator(".lobby")).toBeVisible();
	return page;
}
async function callsOf(page: Page): Promise<Calls> { return await page.evaluate(() => (window as unknown as { calls: Calls }).calls); }
async function flashes(pages: readonly Page[]): Promise<number[]> { return await Promise.all(pages.map(async page => (await callsOf(page)).flashes)); }

for (const gameId of ["viela", "roachlike", "kaamoskuume", "snagari"]) {
	test(`${gameId} flashes the window of the player whose turn begins, and nobody else's`, async function ({ browser, request }) {
		test.setTimeout(60000);
		const response = await request.post("/api/rooms", { data: { gameId } });
		const { id } = await response.json() as { id: string };
		const pages = [await join(browser, id, gameId, "Aino"), await join(browser, id, gameId, "Eero")];
		try {
			for (const page of pages) { await page.getByRole("button", { name: "Olen valmis", exact: true }).click(); }
			await expect.poll(async () => (await flashes(pages)).toSorted(), { timeout: 15000 }).toEqual([0, 1]);
			const mine = pages[(await flashes(pages)).indexOf(1)]!;
			expect((await callsOf(mine)).moving).toBe(0);
			// The flash goes away by itself.
			await expect(mine.locator(".turn-call")).toHaveCount(0, { timeout: 4000 });
			if (gameId !== "kaamoskuume") { return; }
			// A hand on the mouse puts the reminder off.
			await mine.waitForTimeout(6000);
			await mine.mouse.move(300, 300); await mine.mouse.move(320, 310);
			await mine.waitForTimeout(8000);
			expect(await flashes([mine])).toEqual([1]);
			const { sounds } = await callsOf(mine);
			await expect.poll(async () => await flashes([mine]), { timeout: 8000 }).toEqual([2]);
			expect((await callsOf(mine)).sounds).toBeGreaterThan(sounds);
			await mine.getByRole("button", { name: "Lähde hankeen" }).click();
			expect((await flashes(pages)).toSorted()).toEqual([0, 2]);
		}
		finally { for (const page of pages) { await page.context().close(); } }
	});
}
