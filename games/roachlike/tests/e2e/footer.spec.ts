import { expect, test } from "@playwright/test";
import { createRoom } from "./helpers";

test("the Roachlike invite credits Cockroach Poker and ElevenLabs", async function ({ page, request }) {
	await page.goto(`/r/${await createRoom(request)}`);
	await expect(page.getByRole("link", { name: "Cockroach Poker" })).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Cockroach_Poker");
	await expect(page.getByText("Based on Cockroach Poker, designed by Jacques Zeimet.")).toBeVisible();
	await expect(page.getByText("Äänitehosteet: elevenlabs.io")).toBeVisible();
	await expect(page).toHaveTitle(/elevenlabs\.io/);
});

test("rules dialog takes focus, traps keyboard navigation and restores focus", async function ({ page, request }) {
	await page.goto(`/r/${await createRoom(request)}`);
	const opener = page.getByRole("button", { name: "Miten pelataan? ↗" });
	await opener.focus();
	await opener.click();
	const close = page.getByRole("button", { name: "Sulje" });
	await expect(close).toBeFocused();
	await page.keyboard.press("Shift+Tab");
	await expect(close).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog")).toBeHidden();
	await expect(opener).toBeFocused();
});
