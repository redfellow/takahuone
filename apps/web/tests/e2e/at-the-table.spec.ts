// What every game's table has in common: those who watch are in sight, a phone's top bar is short, and the host can take everyone back to the lobby.
import { expect, test, type Browser, type Page } from "@playwright/test";

async function join(browser: Browser, roomId: string, gameId: string, name: string, phone = false): Promise<Page> {
	const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, reducedMotion: "reduce" });
	const page = await context.newPage();
	await page.addInitScript(function (game) { localStorage.setItem(`${game}:tutorial`, "false"); localStorage.setItem("torakka:guided", "false"); }, gameId);
	await page.goto(`/r/${roomId}`);
	await page.getByRole("textbox").fill(name);
	await page.getByRole("button", { name: /^(Liity|Astu)/ }).click();
	await expect(page.locator(".lobby, .app--game")).toBeVisible();
	return page;
}

for (const gameId of ["viela", "roachlike", "kaamoskuume", "snagari"]) {
	test(`${gameId} shows who is watching, and the host returns to the lobby although somebody arrived during the question`, async function ({ browser, request }) {
		const { id } = await (await request.post("/api/rooms", { data: { gameId } })).json() as { id: string };
		const pages = [await join(browser, id, gameId, "Aino", true), await join(browser, id, gameId, "Eero")];
		const [host, guest] = pages as [Page, Page];
		try {
			for (const page of pages) { await page.getByRole("button", { name: "Olen valmis", exact: true }).click(); }
			for (const page of pages) { await expect(page.locator(".app--game")).toBeVisible({ timeout: 10000 }); }
			await expect(guest.locator(".spectators")).toHaveCount(0);
			// The logos and at most two rows of controls, each 44 px for fingers.
			expect((await host.locator(".room-topbar").boundingBox())!.height).toBeLessThanOrEqual(175);
			expect(await host.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

			await host.getByRole("button", { name: "Takaisin pelin aulaan" }).click();
			const question = host.getByRole("dialog");
			await expect(question).toBeVisible();
			const watcher = await join(browser, id, gameId, "Katri");
			pages.push(watcher);
			for (const page of pages) {
				const list = page.locator(".spectators");
				await expect(list).toContainText("Katsomossa 1");
				await expect(list.getByRole("listitem")).toHaveText(page === watcher ? "Katri (sinä)" : "Katri");
			}
			await question.getByRole("button", { name: "Kyllä" }).click();
			for (const page of pages) { await expect(page.locator(".lobby")).toBeVisible(); }
			await expect(host.getByRole("alert")).toHaveCount(0);
		}
		finally { for (const page of pages) { await page.context().close(); } }
	});
}
