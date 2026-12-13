import { test, expect } from "@playwright/test";
import { activeOf, createRoom, join, playTurn, rollWith, startGame } from "./helpers";

test("the host picks Tukos in the lobby, the guest sees it, and a pint beside a rival's coaster refuses the taxi", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const guest = await join(browser, roomId, "Benjamin");
	try {
		// Only the host gets the choice cards; the guest sees a sign that follows the host's pick.
		await expect(guest.page.locator(".mode-picker--sign")).toContainText("Perinteinen");
		await expect(guest.page.getByRole("button", { name: /^Tukos/ })).toHaveCount(0);
		await guest.page.getByRole("button", { name: "Olen valmis" }).click();
		await expect(host.page.getByText("Valmiina")).toBeVisible();
		await host.page.getByRole("button", { name: /^Tukos/ }).click();
		await expect(host.page.getByRole("button", { name: /^Tukos/ })).toHaveAttribute("aria-pressed", "true");
		await expect(guest.page.locator(".mode-picker--sign")).toContainText("Tukos");
		// A new mode needs everyone's ready again.
		await expect(guest.page.getByRole("button", { name: "Olen valmis" })).toBeVisible();

		await startGame([host.page, guest.page]);
		await expect(host.page.locator(".topbar__mode")).toHaveText("Tukos");
		await expect(guest.page.locator(".topbar__mode")).toHaveText("Tukos");
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;
		await playTurn(request, first, roomId, [[[1, 1, 1, 1], "2 ja 2"]]);
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(second.locator(".table--my-turn")).toBeVisible();

		// The second player's pint lands on the first player's coaster: no taxi until it moves on.
		await playTurn(request, second, roomId, [[[1, 1, 1, 1], "2 ja 2"]]);
		const taxi = second.getByRole("button", { name: "Taksi!", exact: true });
		await expect(taxi).toBeDisabled();
		await expect(second.locator(".turn-controls__result--blocked")).toContainText("Tukos!");
		// Moving another pub leaves the blocked pint where it is.
		await rollWith(request, second, roomId, [1, 2, 3, 3], "Vielä yhdet!");
		await expect(second.locator(".options--armed")).toBeVisible();
		await second.getByRole("button", { name: /^3 ja 6:/ }).click();
		await expect(taxi).toBeDisabled();
		await rollWith(request, second, roomId, [1, 1, 1, 1], "Vielä yhdet!");
		await expect(second.locator(".options--armed")).toBeVisible();
		// Four ones make the same move in all three boxes.
		await second.getByRole("button", { name: /^2:/ }).first().click();
		await expect(taxi).toBeEnabled();
		await expect(second.locator(".turn-controls__result--blocked")).toHaveCount(0);
	}
	finally {
		await host.context.close(); await guest.context.close();
	}
});

test("in Pikakierros the preview and the result line show a pint jumping a rival's coaster", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const guest = await join(browser, roomId, "Benjamin");
	try {
		await host.page.getByRole("button", { name: /^Pikakierros/ }).click();
		await expect(guest.page.locator(".mode-picker--sign")).toContainText("Pikakierros");
		await startGame([host.page, guest.page]);
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;
		await playTurn(request, first, roomId, [[[3, 4, 6, 6], "7 ja 12"]]);
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(second.locator(".table--my-turn")).toBeVisible();

		// Both pints jump the first player's coasters on round 1 and land on round 2.
		await rollWith(request, second, roomId, [3, 4, 6, 6], "Tilaa kalja");
		await expect(second.locator(".options--armed")).toBeVisible();
		await second.mouse.move(0, 0);
		await second.getByRole("button", { name: /^7 ja 12:/ }).hover();
		await expect(second.locator(".pub--7 [data-round=\"2\"] .pint--preview")).toBeVisible();
		await expect(second.locator(".pub--12 [data-round=\"2\"] .pint--preview")).toBeVisible();
		await second.getByRole("button", { name: /^7 ja 12:/ }).click();
		await expect(second.locator(".turn-controls__result")).toContainText("Plevna +2, Teerenpeli +2");
		await expect(first.locator(".turn-controls__result")).toContainText("Plevna +2, Teerenpeli +2");
	}
	finally {
		await host.context.close(); await guest.context.close();
	}
});
