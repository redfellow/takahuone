import { expect, type APIRequestContext, type Page } from "@playwright/test";

export async function createRoom(request: APIRequestContext): Promise<string> {
	const response = await request.post("/api/rooms", { data: { gameId: "roachlike" } });
	expect(response.ok()).toBe(true);
	return (await response.json() as { id: string }).id;
}

export async function join(page: Page, id: string, name: string): Promise<void> {
	await page.goto(`/r/${id}`);
	await page.getByLabel("Millä nimellä sinua kirotaan?").fill(name);
	await page.getByRole("button", { name: /^Liity pöytään/ }).click();
	await expect(page.locator(".lobby, .table")).toBeVisible();
}

export async function startGame(pages: Page[]): Promise<void> {
	for (const page of pages) { await page.getByRole("button", { name: "Olen valmis", exact: true }).click(); }
	for (const page of pages) { await expect(page.locator(".table")).toBeVisible({ timeout: 10000 }); }
}

export async function activeOf(pages: Page[]): Promise<Page> {
	await expect.poll(async function () {
		const counts = await Promise.all(pages.map(page => page.locator(".hand-card:not(:disabled)").count()));
		return counts.findIndex(count => count > 0);
	}).toBeGreaterThanOrEqual(0);
	for (const page of pages) { if (await page.locator(".hand-card:not(:disabled)").count()) { return page; } }
	throw new Error("No active player");
}
