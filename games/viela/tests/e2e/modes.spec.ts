import { test, expect } from "@playwright/test";
import { activeOf, createRoom, join, playTurn, rollWith, startGame } from "./helpers";

const lobbyChoices = [
	{ role: "button", name: /^Varattu pöytä/, kind: "set-mode", selected: true },
	{ role: "button", name: /^Hahmo 2$/, kind: "set-avatar", selected: true },
	{ role: "button", name: /^Tumma$/, kind: "set-drink", selected: true },
	{ role: "checkbox", name: "Näytä Bat-Signaali", kind: "set-background", selected: true },
	{ role: "checkbox", name: "Näytä pöytä avoimien listalla", kind: "set-open", selected: false }
] as const;

for (const { role, name, kind, selected } of lobbyChoices) {
	test(`a pending ${kind} command keeps the rest of the lobby visually steady`, async function ({ page, request }) {
		const roomId = await createRoom(request);
		let sendChoice: (() => void) | undefined;
		let deliverArtwork: (() => void) | undefined;
		if (kind === "set-background") {
			await page.route("**/art/hero-bat-signal.webp", async function (route) {
				await new Promise<void>(function (resolve) { deliverArtwork = resolve; });
				await route.continue();
			});
		}
		await page.routeWebSocket(/\/socket\.io\//, function (socket) {
			const server = socket.connectToServer();
			socket.onMessage(function (message) {
				if (typeof message === "string" && message.includes(`"kind":"${kind}"`)) {
					sendChoice = () => server.send(message);
				}
				else { server.send(message); }
			});
		});
		await page.goto(`/r/${roomId}`);
		await page.getByLabel("Millä nimellä tilaat?").fill("Aino");
		await page.getByRole("button", { name: "Liity seuraan" }).click();
		const choice = page.getByRole(role, { name });
		const ready = page.getByRole("button", { name: "Olen valmis" });
		const avatar = page.getByRole("button", { name: "Hahmo 3", exact: true });
		const avatarBackground = await avatar.evaluate(element => getComputedStyle(element).backgroundColor);
		await choice.click();
		await expect.poll(() => sendChoice).toBeDefined();
		await expect(choice).toBeDisabled();
		await expect(ready).toHaveCSS("border-top-style", "solid");
		await expect(avatar).toHaveCSS("background-color", avatarBackground);
		sendChoice!();
		if (role === "checkbox") { await expect(choice).toBeChecked({ checked: selected }); }
		else { await expect(choice).toHaveAttribute("aria-pressed", "true"); }
		await expect(ready).toBeEnabled();
		if (kind === "set-background") {
			await expect.poll(() => deliverArtwork).toBeDefined();
			await expect(page.locator(".app")).not.toHaveClass(/app--bat-signal/);
			deliverArtwork!();
			await expect(page.locator(".app")).toHaveClass(/app--bat-signal/);
		}
	});
}

test("the host picks Varattu pöytä in the lobby, the guest sees it, and a taxi from a taken round banks one round less", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const guest = await join(browser, roomId, "Benjamin");
	try {
		// Only the host gets the choice cards; the guest sees a sign that follows the host's pick.
		await expect(guest.page.locator(".mode-picker--sign")).toContainText("Perinteinen");
		await expect(guest.page.getByRole("button", { name: /^Varattu pöytä/ })).toHaveCount(0);
		await guest.page.getByRole("button", { name: "Olen valmis" }).click();
		await expect(host.page.getByText("Valmiina")).toBeVisible();
		await host.page.getByRole("button", { name: /^Varattu pöytä/ }).click();
		await expect(host.page.getByRole("button", { name: /^Varattu pöytä/ })).toHaveAttribute("aria-pressed", "true");
		await expect(guest.page.locator(".mode-picker--sign")).toContainText("Varattu pöytä");
		// A new mode needs everyone's ready again.
		await expect(guest.page.getByRole("button", { name: "Olen valmis" })).toBeVisible();

		await startGame([host.page, guest.page]);
		await expect(host.page.locator(".topbar__mode")).toHaveText("Varattu pöytä");
		await expect(guest.page.locator(".topbar__mode")).toHaveText("Varattu pöytä");
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;
		await playTurn(request, first, roomId, [[[1, 1, 1, 1], "2 ja 2"]]);
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(second.locator(".table--my-turn")).toBeVisible();

		// The second player's pint lands on the first player's coaster: the taxi is still free and tells what it costs.
		await playTurn(request, second, roomId, [[[1, 1, 1, 1], "2 ja 2"]]);
		const warning = second.locator(".turn-controls__live .turn-controls__result--slip");
		await expect(warning).toHaveText("Paikka on varattu: taksi tiputtaa sinut kierroksen alaspäin.");
		await expect(first.locator(".turn-controls__live .turn-controls__result--slip")).toHaveCount(0);
		const firstName = first === host.page ? "Aino" : "Benjamin";
		const secondName = first === host.page ? "Benjamin" : "Aino";
		const coaster = (page: typeof first, round: number, name: string) => page.locator(`.pub--2 [data-round="${round}"]`).getByRole("img", { name, exact: true });
		await expect(coaster(second, 2, firstName)).toBeVisible();
		await second.getByRole("button", { name: "Taksi!", exact: true }).click();
		for (const page of [first, second]) {
			await expect(page.locator(".outcome")).toContainText("paikka varattu, kierros alaspäin: Ohranjyvä");
			await expect(coaster(page, 1, secondName)).toBeVisible();
			await expect(coaster(page, 2, firstName)).toBeVisible();
			await expect(coaster(page, 2, secondName)).toHaveCount(0);
			await expect(page.locator(".log li").first()).toContainText("paikka varattu, kierros alaspäin: Ohranjyvä");
		}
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
		await rollWith(request, second, roomId, [3, 4, 6, 6], "first");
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
