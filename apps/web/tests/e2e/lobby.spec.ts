import { expect, test } from "@playwright/test";

const LOBBIES = [
	{ gameId: "viela", join: "Liity seuraan" },
	{ gameId: "roachlike", join: "Liity pöytään" },
	{ gameId: "kaamoskuume", join: "Astu kämppään" }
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
				await page.getByRole("button", { name: "Olen valmis" }).click();
			}
			for (const page of pages) {
				await page.evaluate(() => scrollTo(0, 0));
				await expect(page.locator(".countdown")).toBeInViewport({ ratio: 1 });
			}
			await Promise.all(contexts.map(context => context.close()));
			await expect(listed).toHaveCount(0, { timeout: 10000 });
		}
		finally { await Promise.all(contexts.map(context => context.close())); }
	});
}
