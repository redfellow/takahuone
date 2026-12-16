import { expect, test } from "@playwright/test";
import { createRoom, join } from "./helpers";

test("an open lobby links to its themed invite until made private", async function ({ browser, request }) {
	const id = await createRoom(request);
	const hostContext = await browser.newContext();
	const visitorContext = await browser.newContext();
	try {
		const host = await hostContext.newPage();
		await join(host, id, "Avo-Reiska");
		await host.getByRole("button", { name: /Herrasmiespokeri/ }).click();
		await expect(host.locator(".app")).toHaveClass(/theme--herrasmiespokeri/);
		await expect(host.getByRole("button", { name: /Herrasmiespokeri/ })).toHaveAttribute("aria-pressed", "true");
		const openSetting = host.getByLabel("Näytä pöytä avoimien listalla");
		await expect(openSetting).toBeChecked();
		await expect(host.locator(".topbar__status")).toHaveText("Avoin pöytä");

		const visitor = await visitorContext.newPage();
		await visitor.goto("/");
		const room = visitor.locator(`.open-room[href="/r/${id}"]`);
		await expect(room).toHaveAccessibleName(/(?=.*Örkkipokka)(?=.*Avo-Reiska)/);
		await expect(room.locator(".open-room__details")).toContainText(/\b1\b/);
		await room.click();
		await expect(visitor.locator(".landing")).toHaveClass(/theme--herrasmiespokeri/);
		await expect(visitor.getByText("Herrasmies vai täyttä paskaa?", { exact: false })).toBeVisible();

		await visitor.goBack();
		await expect(room).toBeVisible();
		await openSetting.click();
		await expect(openSetting).not.toBeChecked();
		await expect(host.locator(".topbar__status")).toHaveText("Yksityinen pöytä");
		await expect(room).toHaveCount(0, { timeout: 7000 });
		await visitor.goto(`/r/${id}`);
		await expect(visitor.locator(".landing")).toHaveClass(/theme--herrasmiespokeri/);
	}
	finally {
		await hostContext.close();
		await visitorContext.close();
	}
});
