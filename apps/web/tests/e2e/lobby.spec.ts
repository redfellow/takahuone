import { expect, test } from "@playwright/test";

const LOBBIES = [
	{ gameId: "viela", join: "Liity seuraan" },
	{ gameId: "roachlike", join: "Liity pöytään" },
	{ gameId: "kaamoskuume", join: "Astu kämppään" },
	{ gameId: "sauna", join: "Astu saunaan" }
] as const;

for (const { gameId, join } of LOBBIES) {
	test(`"Olen valmis" and the countdown stay in sight in the ${gameId} lobby, and the table leaves the front page with its last person`, async function ({ browser, request, page: visitor }) {
		const created = await request.post("/api/rooms", { data: { gameId } });
		expect(created.ok()).toBe(true);
		const { id } = await created.json() as { id: string };
		const contexts = await Promise.all([{ width: 1280, height: 720 }, { width: 360, height: 640 }].map(viewport => browser.newContext({ viewport, reducedMotion: "reduce" })));
		try {
			const pages = await Promise.all(contexts.map(context => context.newPage()));
			for (const [index, page] of pages.entries()) {
				await page.goto(`/r/${id}`);
				await page.getByRole("textbox").first().fill(index === 0 ? "Aino" : "Pekka");
				await page.getByRole("button", { name: join }).click();
				await expect(page.locator(".lobby")).toBeVisible();
			}
			await visitor.goto("/");
			const listed = visitor.locator(`.open-room[href="/r/${id}"]`);
			await expect(listed).toBeVisible();
			for (const page of pages) {
				await page.evaluate(() => scrollTo(0, 0));
				await expect(page.getByRole("button", { name: "Olen valmis" })).toBeInViewport({ ratio: 1 });
			}
			// The test server's countdown is over in a moment, so both pages watch for it before the last player is ready.
			const countdowns = pages.map(page => page.waitForFunction(function () {
				const box = document.querySelector(".countdown")?.getBoundingClientRect();
				return box && { top: box.top, below: innerHeight - box.bottom };
			}));
			for (const page of pages) { await page.getByRole("button", { name: "Olen valmis" }).click(); }
			for (const countdown of countdowns) {
				const place = (await (await countdown).jsonValue())!;
				expect(place.top).toBeGreaterThanOrEqual(0);
				expect(place.below).toBeGreaterThanOrEqual(0);
			}
			await Promise.all(contexts.map(context => context.close()));
			await expect(listed).toHaveCount(0, { timeout: 10000 });
		}
		finally { await Promise.all(contexts.map(context => context.close())); }
	});
	test(`a lone host visits the profile from the ${gameId} lobby on a phone and gets the table back`, async function ({ browser, request }) {
		const created = await request.post("/api/rooms", { data: { gameId } });
		const { id } = await created.json() as { id: string };
		const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
		try {
			const page = await context.newPage();
			await page.goto(`/r/${id}`);
			await page.getByRole("textbox").first().fill("Aino");
			await page.getByRole("button", { name: join }).click();
			const players = page.locator(".lobby-player");
			await expect(players).toContainText(["Aino (sinä)"]);
			// The lobby has the invite link once, above the players.
			const invite = page.locator(".invite-copy__button");
			await expect(invite).toHaveCount(1);
			await expect(page.getByRole("button", { name: "Kopioi kutsulinkki" })).toHaveCount(0);
			expect((await invite.boundingBox())!.y).toBeLessThan((await players.first().boundingBox())!.y);
			await expect(page.locator(".quick-rules:not([open])")).toHaveCount(0);

			await page.getByRole("link", { name: "Oma profiili" }).click();
			await expect(page.getByRole("heading", { name: "Oma profiili" })).toBeVisible();
			await page.getByRole("link", { name: "Takaisin pöytään" }).click();
			await expect(page).toHaveURL(new RegExp(`/r/${id}$`));
			await expect(players).toContainText(["Aino (sinä)"]);
			await expect(page.getByRole("button", { name: "Sulje pöytä" })).toBeVisible();
			// The short rules were open on the first visit only.
			await expect(page.locator(".quick-rules[open]")).toHaveCount(0);
		}
		finally { await context.close(); }
	});
}

test("the lobby grows on a big screen", async function ({ page, request }) {
	const created = await request.post("/api/rooms", { data: { gameId: "kaamoskuume" } });
	const { id } = await created.json() as { id: string };
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(`/r/${id}`);
	await page.getByRole("textbox").first().fill("Aino");
	await page.getByRole("button", { name: "Astu kämppään" }).click();
	const ready = page.getByRole("button", { name: "Olen valmis" });
	const ordinary = (await ready.boundingBox())!.height;
	await page.setViewportSize({ width: 2800, height: 1500 });
	await expect.poll(async () => (await ready.boundingBox())!.height / ordinary).toBeCloseTo(1.4, 1);
	await expect(ready).toBeInViewport({ ratio: 1 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
