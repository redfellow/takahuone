import { expect, test, type Page, type APIRequestContext } from "@playwright/test";
import { createRoom, join, startGame } from "./helpers";

async function createSoloTable(page: Page, request: APIRequestContext, seatCount: number, reduced = true, guided = false): Promise<string> {
	const id = await createRoom(request);
	await join(page, id, `Testaaja ${seatCount}`);
	for (let count = 2; count <= seatCount; count++) {
		await page.getByRole("button", { name: "Lisää tietokonepelaaja" }).click();
		await expect(page.locator(".lobby-player")).toHaveCount(count);
	}
	await expect(page.getByLabel("Opasta ensimmäisellä vuorollani")).toBeChecked();
	if (!guided) { await page.getByLabel("Opasta ensimmäisellä vuorollani").uncheck(); }
	await page.getByLabel("Vähennä animaatioita").setChecked(reduced);
	await startGame([page]);
	return id;
}

async function playToEnd(page: Page): Promise<void> {
	for (let step = 0; step < 220; step++) {
		const ended = page.getByText("Se oli siinä.", { exact: true });
		const card = page.locator(".hand-card:not(:disabled)").first();
		const believe = page.locator(".responses button:not(:disabled)").filter({ hasText: /^Uskon$/ });
		await expect(card.or(believe).or(ended).first()).toBeVisible({ timeout: 10000 });
		if (await ended.isVisible()) { return; }
		if (await card.isVisible()) {
			await card.click();
			await page.locator(".seat--targetable .seat__target").first().click();
			const claim = page.locator(".claim-card--truth");
			await claim.click();
			await expect(claim).toHaveAttribute("aria-pressed", "true");
			await claim.click();
			await expect(claim).toBeHidden();
		}
		else if (await believe.isVisible()) {
			const response = await believe.elementHandle();
			await believe.click();
			await response!.waitForElementState("hidden");
		}
	}
	throw new Error("Solo browser game did not finish within 220 actions.");
}

async function closeSoloTable(page: Page): Promise<void> {
	if (!new URL(page.url()).pathname.startsWith("/r/")) { return; }
	const accept = page.getByRole("dialog").getByRole("button", { name: "Kyllä" });
	const endPlaying = page.getByRole("button", { name: "Lopeta pelaaminen", exact: true });
	const stop = page.getByRole("button", { name: "Lopeta peli", exact: true });
	const close = page.getByRole("button", { name: "Sulje pöytä", exact: true });
	await expect(endPlaying.or(stop).or(close).first()).toBeVisible();
	if (await stop.isVisible()) {
		// Stop on the human turn so a computer move cannot stale the confirmation.
		const humanTurn = page.locator(".hand-card:not(:disabled), .responses button:not(:disabled)");
		await expect(humanTurn.or(endPlaying).first()).toBeVisible({ timeout: 10000 });
		if (await stop.isVisible()) {
			await stop.click();
			await accept.click();
			await expect(endPlaying).toBeVisible();
		}
	}
	await (await endPlaying.isVisible() ? endPlaying : close).click();
	await accept.click();
	await expect(page).toHaveURL("/");
}

test.afterEach(async function ({ page }) {
	await closeSoloTable(page).catch(function () { return; });
});

test("first-turn guidance defaults on and its dismissal survives reload", async function ({ page, request }) {
	await createSoloTable(page, request, 2, true, true);
	const tutorial = page.getByRole("dialog", { name: "Lisätiedot" });
	await expect(tutorial.getByRole("heading", { name: "Pieni peliohje" })).toBeVisible();
	await tutorial.getByRole("button", { name: "Selvä, pokka pitää ✕" }).click();
	await expect(tutorial).toBeHidden();
	await page.reload();
	await expect(page.getByText("Kaikki näyttävät syyllisiltä.")).toBeVisible();
	await expect(page.locator(".hand-card:not(:disabled)").first().or(page.locator(".responses")).first()).toBeVisible();
	await expect(tutorial).toBeHidden();
});

test("a game in play runs no fast clock that re-renders the table", async function ({ page, request }) {
	await page.addInitScript(function () {
		const live = new Map<number, number>();
		const set = window.setInterval.bind(window);
		const clear = window.clearInterval.bind(window);
		window.setInterval = function (handler: TimerHandler, delay?: number, ...args: unknown[]): number {
			const id = set(handler, delay, ...args);
			live.set(id, Number(delay ?? 0));
			return id;
		} as typeof window.setInterval;
		window.clearInterval = function (id?: number): void {
			if (id !== undefined) { live.delete(id); }
			clear(id);
		} as typeof window.clearInterval;
		Object.assign(window, { liveIntervalDelays: function () { return [...live.values()]; } });
	});
	await createSoloTable(page, request, 2);
	await expect(page.locator(".hand-card").first()).toBeVisible();
	await page.waitForTimeout(500);
	const delays = await page.evaluate(() => (window as unknown as { liveIntervalDelays: () => number[] }).liveIntervalDelays());
	expect(delays.filter(delay => delay < 1000)).toEqual([]);
});

test("a spectator may request an idle player's seat once the prompt is a minute old", async function ({ browser, page, request }) {
	const id = await createSoloTable(page, request, 2);
	const host = page.locator(".seat--active").filter({ hasText: "Testaaja 2" });
	await expect(host).toBeVisible();
	const spectatorContext = await browser.newContext();
	try {
		const spectator = await spectatorContext.newPage();
		await spectator.clock.install();
		await join(spectator, id, "Katsoja");
		const idleSeat = spectator.locator(".seat--active").filter({ hasText: "Testaaja 2" });
		await expect(idleSeat).toBeVisible();
		await spectator.clock.runFor(2000);
		await expect(spectator.getByRole("button", { name: "Pyydä paikkaa" })).toHaveCount(0);
		await spectator.clock.fastForward(61000);
		await expect(idleSeat.getByRole("button", { name: "Pyydä paikkaa" })).toBeVisible();
	}
	finally { await spectatorContext.close(); }
});

for (const seatCount of [2, 3, 6]) {
	test(`solo game completes with ${seatCount} seats`, async function ({ page, request }) {
		test.setTimeout(180000);
		await createSoloTable(page, request, seatCount);
		await expect(page.locator(".seat")).toHaveCount(seatCount);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
		await playToEnd(page);
		await expect(page.getByText("ILLAN EPÄONNISTUJA")).toBeVisible();
		await expect(page.locator(".history tbody tr")).toHaveCount(seatCount);
		if (seatCount === 3) {
			await page.getByRole("button", { name: "Uusi peli samalla porukalla" }).click();
			await expect(page.locator(".seat")).toHaveCount(seatCount);
			await expect(page.locator(".hand-card").first()).toBeVisible();
		}
		await closeSoloTable(page);
	});
}

test("six-seat table fits a portrait Chrome viewport", async function ({ browser, request }, testInfo) {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
	const page = await context.newPage();
	try {
		await createSoloTable(page, request, 6);
		await expect(page.locator(".seat")).toHaveCount(6);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
		await page.screenshot({ path: testInfo.outputPath("six-seat-mobile.png"), fullPage: true });
		await closeSoloTable(page);
	}
	finally { await context.close(); }
});

test("game stage scales fluidly and remains centered on a 5K-sized CSS viewport", async function ({ browser, request }, testInfo) {
	const context = await browser.newContext({ viewport: { width: 2300, height: 1250 } });
	const page = await context.newPage();
	try {
		await createSoloTable(page, request, 4);
		await page.getByRole("button", { name: "Koko näyttö" }).click();
		await expect(page.locator(".game-stage")).toHaveCSS("zoom", "1.2");
		await page.setViewportSize({ width: 2993, height: 1615 });
		const metrics = await page.locator(".game-stage").evaluate(function (stage) {
			const bounds = stage.getBoundingClientRect();
			return { zoom: getComputedStyle(stage).zoom, left: bounds.left, right: bounds.right, bottom: bounds.bottom, viewportWidth: innerWidth, viewportHeight: innerHeight, scrollWidth: document.documentElement.scrollWidth };
		});
		expect(metrics.zoom).toBe("1.4");
		expect(Math.abs(metrics.left - (metrics.viewportWidth - metrics.right))).toBeLessThan(3);
		expect(metrics.bottom).toBeLessThanOrEqual(metrics.viewportHeight);
		expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewportWidth);
		await page.screenshot({ path: testInfo.outputPath("game-stage-5k.png"), fullPage: true });
		await page.getByRole("button", { name: "Poistu koko näytöstä" }).click();
		await closeSoloTable(page);
	}
	finally { await context.close(); }
});

async function startChallenge(page: Page, checkTurnBanner = false): Promise<void> {
	const card = page.locator(".hand-card:not(:disabled)").first();
	const believe = page.locator(".responses button:not(:disabled)").filter({ hasText: /^Uskon$/ });
	const ended = page.getByText("Se oli siinä.", { exact: true });
	for (let turn = 0; turn < 30; turn++) {
		await expect(card.or(believe).or(ended).first()).toBeVisible({ timeout: 10000 });
		if (await ended.isVisible()) { break; }
		if (await card.isVisible()) {
			if (checkTurnBanner) { await expect(page.locator(".turn-banner")).toBeVisible(); }
			await card.click();
			await page.locator(".seat--targetable .seat__target").first().click();
			const claim = page.locator(".claim-card--truth");
			await claim.click();
			await expect(claim).toHaveAttribute("aria-pressed", "true");
			await claim.click();
			return;
		}
		await expect(page.locator(".playing-card")).not.toHaveClass(/known/);
		// The computer may play its next card at once, so wait for this card's own button to go rather than for an empty table.
		const response = await believe.elementHandle();
		await believe.click();
		await response!.waitForElementState("hidden");
		await expect(page.locator(".resolution")).toBeHidden({ timeout: 5000 });
	}
	throw new Error("Human player did not receive an initiation turn.");
}

test("resolution exposes the accessible showdown without leaking the incoming card", async function ({ page, request }) {
	await createSoloTable(page, request, 2, false);
	await startChallenge(page, true);
	await expect(page.locator(".resolution")).toBeVisible({ timeout: 10000 });
	await expect(page.locator(".decision-token")).toBeVisible();
	await expect(page.locator(".showdown__card")).toHaveCount(2);
});

test("computer answer shows Totta or Valhetta feedback", async function ({ page, request }) {
	await createSoloTable(page, request, 2, false);
	await startChallenge(page);
	await expect(page.locator(".resolution")).toBeVisible({ timeout: 10000 });
	await expect(page.locator(".decision-token")).toBeVisible();
	await expect(page.locator(".decision-token")).toContainText(/Uskon|En usko|uskoi|ei uskonut/);
	await expect(page.locator(".showdown__stamp")).toHaveText(/TOTTA|VALHE/);
});
