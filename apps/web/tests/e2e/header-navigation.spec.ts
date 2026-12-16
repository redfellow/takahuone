import { expect, test, type Page } from "@playwright/test";

async function join(page: Page, path: string, name: string): Promise<void> {
	await page.goto(path);
	await page.getByRole("textbox", { name: "Millä nimellä tilaat?" }).fill(name);
	await page.getByRole("button", { name: "Liity seuraan", exact: true }).click();
	await expect(page.locator(".lobby")).toBeVisible();
}

test("the header separates going home from returning the table to its lobby", async function ({ page, browser, request }) {
	const response = await request.post("/api/rooms", { data: { gameId: "viela" } });
	expect(response.ok()).toBe(true);
	const path = `/r/${(await response.json() as { id: string }).id}`;
	const guest = await browser.newPage();
	try {
		await join(page, path, "Isäntä");
		await join(guest, path, "Vieras");
		const header = page.locator(".room-topbar");
		const home = header.getByRole("link", { name: "Takahuone" });
		const lobby = header.getByRole("button", { name: "Takaisin pelin aulaan" });
		const dialog = page.getByRole("dialog");
		await expect(header.getByRole("img", { name: "Vielä yhdet" })).toBeVisible();
		await expect(lobby).toHaveCount(0);
		await home.click();
		await expect(dialog).toContainText("Poistutaanko pöydästä Takahuoneen etusivulle?");
		await dialog.getByRole("button", { name: "Peruuta" }).click();
		await expect(page).toHaveURL(path);

		await page.getByRole("button", { name: "Olen valmis", exact: true }).click();
		await guest.getByRole("button", { name: "Olen valmis", exact: true }).click();
		await expect(guest.locator(".app--game")).toBeVisible();
		await expect(guest.getByRole("button", { name: "Takaisin pelin aulaan" })).toHaveCount(0);
		await lobby.click();
		await expect(dialog).toContainText("Lopetetaanko peli kesken ja palataanko kaikkien kanssa aulaan?");
		await dialog.getByRole("button", { name: "Peruuta" }).click();
		await expect(page.locator(".app--game")).toBeVisible();
		await lobby.click();
		await dialog.getByRole("button", { name: "Kyllä" }).click();
		await expect(page.locator(".lobby")).toBeVisible();
		await expect(guest.locator(".lobby")).toBeVisible();
		await expect(page.getByRole("button", { name: "Olen valmis", exact: true })).toBeVisible();

		await home.click();
		await dialog.getByRole("button", { name: "Kyllä" }).click();
		await expect(page).toHaveURL("/");
		await expect(guest).toHaveURL(path);
		await expect(guest.locator(".lobby")).toBeVisible();
	}
	finally {
		await guest.close();
	}
});
