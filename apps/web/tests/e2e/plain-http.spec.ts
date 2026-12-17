import { expect, test, type Page } from "@playwright/test";

/** Takes away what browsers offer only over HTTPS and on localhost, as when a server at home is opened at http://192.168.1.10:18890. */
function withoutSecureContext(): void {
	Reflect.deleteProperty(Crypto.prototype, "randomUUID");
	Reflect.deleteProperty(Navigator.prototype, "clipboard");
}

test("a table opened over plain HTTP starts a match, and its invite link can be copied by hand", async function ({ browser, request }) {
	const response = await request.post("/api/rooms", { data: { gameId: "viela" } });
	expect(response.ok()).toBe(true);
	const path = `/r/${(await response.json() as { id: string }).id}`;
	const pages: Page[] = [];
	for (const name of ["Aino", "Eero"]) {
		const page = await (await browser.newContext()).newPage();
		pages.push(page);
		await page.addInitScript(withoutSecureContext);
		await page.goto(path);
		expect(await page.evaluate(() => "randomUUID" in crypto || "clipboard" in navigator)).toBe(false);
		await page.getByRole("textbox", { name: "Millä nimellä tilaat?" }).fill(name);
		await page.getByRole("button", { name: "Liity seuraan", exact: true }).click();
		await expect(page.locator(".lobby")).toBeVisible();
	}
	await pages[0]!.locator(".invite-copy__button").click();
	await expect(pages[0]!.getByRole("alert")).toContainText(path);
	for (const page of pages) { await page.getByRole("button", { name: "Olen valmis", exact: true }).click(); }
	for (const page of pages) { await expect(page.locator(".app--game")).toBeVisible(); }
});
