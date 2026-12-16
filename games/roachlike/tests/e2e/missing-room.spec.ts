import { expect, test } from "@playwright/test";
import { createRoom } from "./helpers";

test("the missing-room back link returns to the front page", async function ({ page }) {
	await page.goto("/r/missing-room");
	await expect(page.getByRole("heading", { name: "Pöytää ei löytynyt. Tarkista kutsulinkki." })).toBeVisible();
	await page.evaluate(function () { (window as Window & { spaMarker?: string }).spaMarker = "preserved"; });
	await page.getByRole("link", { name: "Takaisin", exact: true }).click();
	await expect(page).toHaveURL("/");
	await expect(page.getByRole("heading", { level: 1, name: "Takahuone" })).toBeVisible();
	await expect.poll(() => page.evaluate(function () { return (window as Window & { spaMarker?: string }).spaMarker; })).toBe("preserved");
});

test("the previous-room link is shown only while the stored room exists", async function ({ page, request }) {
	await page.addInitScript(function () {
		if (sessionStorage.getItem("resume-room-test-seeded")) { return; }
		sessionStorage.setItem("resume-room-test-seeded", "true");
		localStorage.setItem("takahuone:room", "missing-room");
		localStorage.setItem("takahuone:token:missing-room", "stale-token");
		localStorage.setItem("takahuone:name:missing-room", "Stale name");
	});
	await page.goto("/");
	const resume = page.getByRole("link", { name: "Palaa edelliseen pöytään" });
	await expect.poll(() => page.evaluate(function () { return localStorage.getItem("takahuone:room"); })).toBeNull();
	await expect(resume).toHaveCount(0);
	expect(await page.evaluate(() => ({
		token: localStorage.getItem("takahuone:token:missing-room"),
		name: localStorage.getItem("takahuone:name:missing-room")
	}))).toEqual({ token: null, name: null });

	const id = await createRoom(request);
	await page.evaluate(function (roomId) { localStorage.setItem("takahuone:room", roomId); }, id);
	await page.reload();
	await expect(resume).toHaveAttribute("href", `/r/${id}`);
});
