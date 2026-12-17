import { test, expect, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { activeOf, createRoom, join, startGame } from "./helpers";

test("first-turn response guidance can be dismissed above the highlighted controls", async function ({ browser, request }) {
	const id = await createRoom(request);
	const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
	const pages = await Promise.all(contexts.map(context => context.newPage()));
	try {
		for (let index = 0; index < pages.length; index++) {
			const page = pages[index]!;
			await join(page, id, `Opastus ${index + 1}`);
			await expect(page.getByLabel("Opasta ensimmäisellä vuorollani")).toBeChecked();
			await page.getByLabel("Vähennä animaatioita").check();
		}
		await startGame(pages);
		const actor = await activeOf(pages);
		const receiver = actor === pages[0] ? pages[1]! : pages[0]!;
		await actor.getByRole("button", { name: "Selvä, pokka pitää ✕" }).click();
		await actor.locator(".hand-card:not(:disabled)").first().click();
		await actor.locator(".seat--targetable .seat__target").click();
		const claim = actor.locator(".claim-card--truth");
		await claim.click();
		await expect(claim).toHaveAttribute("aria-pressed", "true");
		await claim.click();
		await expect(receiver.locator(".table")).toHaveClass(/table--choosing-response/);
		await receiver.getByRole("button", { name: "Selvä, pokka pitää ✕" }).click();
		await expect(receiver.getByRole("dialog")).toBeHidden();
		await receiver.reload();
		await expect(receiver.locator(".responses")).toBeVisible();
		await expect(receiver.getByRole("dialog")).toBeHidden();
		await receiver.getByRole("button", { name: "Uskon", exact: true }).click();
		await expect(receiver.locator(".playing-card")).toHaveCount(0);
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("a seated player leaves the lobby through the in-app confirmation", async function ({ browser, request }) {
	const id = await createRoom(request);
	const contexts = await Promise.all([browser.newContext(), browser.newContext({ viewport: { width: 390, height: 844 } })]);
	const pages = await Promise.all(contexts.map(context => context.newPage()));
	try {
		for (let index = 0; index < pages.length; index++) {
			const page = pages[index]!;
			await join(page, id, `Lähtijä ${index + 1}`);
			await expect(page.getByText("Pöytä on katettu.")).toBeVisible();
		}
		const [host, guest] = pages as [typeof pages[0], typeof pages[0]];
		const hostPlayers = host.locator(".lobby-player");
		await expect(hostPlayers).toHaveCount(2);
		await guest.getByRole("button", { name: "Lähde kotiin" }).click();
		const dialog = guest.getByRole("dialog");
		await expect(dialog).toBeVisible();
		await dialog.getByRole("button", { name: "Peruuta" }).click();
		await expect(dialog).toBeHidden();
		await guest.getByRole("button", { name: "Lähde kotiin" }).click();
		await guest.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
		await expect(hostPlayers).toHaveCount(2);
		await guest.getByRole("button", { name: "Lähde kotiin" }).click();
		await dialog.getByRole("button", { name: "Kyllä" }).click();
		await expect(hostPlayers).toHaveCount(1);
		await expect(guest).toHaveURL("/");
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("private room, full game, recap, rematch, hidden hands and reload", async function ({ browser, request }, testInfo) {
	test.setTimeout(180000);
	const id = await createRoom(request);
	const contexts = await Promise.all([browser.newContext(), browser.newContext({ viewport: { width: 390, height: 844 } }), browser.newContext()]);
	const pages = await Promise.all(contexts.map(c => c.newPage()));
	try {
		for (let i = 0; i < 2; i++) {
			await join(pages[i]!, id, `Pelaaja ${i + 1}`);
			await expect(pages[i]!.getByText("Pöytä on katettu.")).toBeVisible();
			await pages[i]!.getByLabel("Vähennä animaatioita").check();
			await pages[i]!.getByLabel("Opasta ensimmäisellä vuorollani").uncheck();
		}
		const visibility = pages[0]!.getByLabel("Näytä pöytä avoimien listalla");
		await visibility.click();
		await expect(visibility).not.toBeChecked();
		await expect(pages[1]!.locator(".topbar__status")).toHaveText("Yksityinen pöytä");
		const players = pages.slice(0, 2);
		await startGame(players);
		// No history yet: no History button before the first match ends.
		await expect(pages[0]!.getByRole("button", { name: /Historia/, includeHidden: true })).toHaveCount(0);
		await join(pages[2]!, id, "Katsoja");
		await expect(pages[2]!.getByText("KATSOMOSSA · VAIN JULKINEN TIETO")).toBeVisible();
		await expect(pages[2]!.locator(".hand-card")).toHaveCount(0);
		// Duplicate cards appear stacked: each copy adds a layer behind the front card, up to four layers in total.
		for (const page of players) {
			const stacks = await page.locator(".hand-card").evaluateAll(cards => cards.map(card => ({ count: Number(card.querySelector(".hand-card__count")?.textContent?.replace("×", "")), layers: card.querySelectorAll(".hand-card__layer").length })));
			expect(stacks.length).toBeGreaterThan(0);
			for (const stack of stacks) { expect(stack.layers).toBe(Math.min(stack.count, 4) - 1); }
		}
		const actor = await activeOf(players);
		const receiver = actor === pages[0] ? pages[1]! : pages[0]!;
		if (actor === pages[0]) {
			const ownSeat = await actor.locator(".seats--around .seat:last-child").boundingBox();
			const firstCard = await actor.locator(".hand-card").first().boundingBox();
			expect(ownSeat).not.toBeNull();
			expect(firstCard).not.toBeNull();
			expect(firstCard!.y).toBeGreaterThanOrEqual(ownSeat!.y + ownSeat!.height + 4);
		}
		await actor.locator(".hand-card:not(:disabled)").first().click();
		await actor.locator(".seat--targetable .seat__target").click();
		await actor.locator(".claim-card").first().click();
		await actor.locator(".claim-card").first().click();
		await expect(actor.locator(".table-routes__segment")).toHaveCount(1);
		await expect(receiver.getByRole("button", { name: "Uskon", exact: true })).toBeVisible();
		await expect(receiver.locator(".playing-card")).not.toHaveClass(/known/);
		if (receiver === pages[0]) {
			const ownSeat = await receiver.locator(".seats--around .seat:last-child").boundingBox();
			const responses = await receiver.locator(".responses").boundingBox();
			expect(ownSeat).not.toBeNull();
			expect(responses).not.toBeNull();
			expect(responses!.y).toBeGreaterThanOrEqual(ownSeat!.y + ownSeat!.height + 4);
		}
		await receiver.getByRole("button", { name: "Uskon", exact: true }).click();
		await expect(receiver.locator(".resolution")).toBeHidden({ timeout: 7000 });
		for (const page of players) {
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
		}
		await pages[1]!.screenshot({ path: testInfo.outputPath("table-mobile.png"), fullPage: true });
		await pages[0]!.screenshot({ path: testInfo.outputPath("table-desktop.png"), fullPage: true });
		await pages[1]!.reload();
		await expect(pages[1]!.getByText("Kaikki näyttävät syyllisiltä.")).toBeVisible();
		await expect(pages[1]!.locator(".hand-card").first()).toBeVisible();
		const ended = pages[0]!.getByText("Se oli siinä.", { exact: true });
		for (let turn = 0; turn < 60; turn++) {
			for (const page of players) { await expect(page.locator(".resolution")).toBeHidden({ timeout: 7000 }); }
			await expect.poll(async function () {
				if (await ended.isVisible()) { return true; }
				const counts = await Promise.all(players.map(page => page.locator(".hand-card:not(:disabled)").count()));
				return counts.some(count => count > 0);
			}).toBe(true);
			if (await ended.isVisible()) { break; }
			const leader = await activeOf(players);
			const target = leader === pages[0] ? pages[1]! : pages[0]!;
			const first = leader.locator(".hand-card:not(:disabled)").first();
			await first.click();
			await leader.locator(".seat--targetable .seat__target").click();
			await leader.locator(".claim-card--truth").click();
			await leader.locator(".claim-card--truth").click();
			await target.getByRole("button", { name: "Uskon", exact: true }).click();
			await expect(target.locator(".playing-card")).toHaveCount(0);
		}
		await expect(pages[0]!.getByText("Se oli siinä.", { exact: true })).toBeVisible();
		await expect(pages[0]!.getByText("ILLAN EPÄONNISTUJA")).toBeVisible();
		await expect(pages[0]!.locator(".history tbody tr")).toHaveCount(2);
		await pages[0]!.getByRole("button", { name: "Uusi peli samalla porukalla" }).click();
		await expect(pages[1]!.getByText("Kortit jaettu. Älä luota kehenkään.")).toBeVisible();
		await expect(pages[1]!.locator(".hand-card").first()).toBeVisible();
		// History after a finished match: the topbar button shows count 1 without opening another menu.
		const historyButton = pages[0]!.locator(".topbar").getByRole("button", { name: /Historia\s*1/ });
		await expect(historyButton).toBeVisible();
		await historyButton.click();
		await expect(pages[0]!.locator(".modal .history tbody tr")).toHaveCount(2);
		await expect(pages[0]!.locator(".modal .history")).toContainText("hävisi.");
	}
	finally { for (const context of contexts) { await context.close(); } }
});

async function passCardOnMobile(browser: Browser, request: APIRequestContext, reducedMotion: "reduce" | "no-preference"): Promise<{ actor: Page; contexts: BrowserContext[] }> {
	const id = await createRoom(request);
	const contexts = await Promise.all([0, 1].map(() => browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion })));
	const pages = await Promise.all(contexts.map(context => context.newPage()));
	for (let index = 0; index < pages.length; index++) {
		const page = pages[index]!;
		await join(page, id, `Kantaja ${index + 1}`);
		await page.getByLabel("Opasta ensimmäisellä vuorollani").uncheck();
	}
	await startGame(pages);
	const actor = await activeOf(pages);
	await actor.locator(".hand-card:not(:disabled)").first().click();
	await actor.locator(".seat--targetable .seat__target").click();
	await actor.locator(".claim-card").first().click();
	await actor.locator(".claim-card").first().click();
	return { actor, contexts };
}

test("Handoff destination on mobile: the card flies from the sender's panel into the highlighted receiver's panel", async function ({ browser, request }) {
	const { actor, contexts } = await passCardOnMobile(browser, request, "no-preference");
	try {
		const flight = await actor.waitForFunction(function () {
			const card = document.querySelector<HTMLElement>(".handoff-card--targeted");
			const table = document.querySelector<HTMLElement>(".table");
			const sender = document.querySelector<HTMLElement>(".seat--sending");
			const receiver = document.querySelector<HTMLElement>(".seat--receiving");
			if (!card || !table || !sender || !receiver) { return null; }
			const style = card.style;
			const bounds = table.getBoundingClientRect();
			const fromX = bounds.left + parseFloat(style.getPropertyValue("--handoff-from-x"));
			const fromY = bounds.top + parseFloat(style.getPropertyValue("--handoff-from-y"));
			const toX = fromX + parseFloat(style.getPropertyValue("--handoff-to-x"));
			const toY = fromY + parseFloat(style.getPropertyValue("--handoff-to-y"));
			function contains(element: HTMLElement, x: number, y: number): boolean {
				const rect = element.getBoundingClientRect();
				return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
			}
			return { distinct: sender !== receiver, startsInSender: contains(sender, fromX, fromY), endsInReceiver: contains(receiver, toX, toY) };
		}, undefined, { timeout: 5000 });
		expect(await flight.jsonValue()).toEqual({ distinct: true, startsInSender: true, endsInReceiver: true });
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("Handoff destination with reduced motion: no card flies and the receiver's panel stays marked", async function ({ browser, request }) {
	const { actor, contexts } = await passCardOnMobile(browser, request, "reduce");
	try {
		const receiver = actor.locator("[data-seat-id].seat--receiving");
		await expect(receiver).toHaveCount(1);
		await expect(actor.locator(".handoff-card")).toBeHidden();
		// Check the mark after the time the full-motion card would already be in flight.
		await actor.waitForTimeout(400);
		await expect(receiver).toHaveCount(1);
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("keeps desktop response controls clear of the local player seat", async function ({ browser, request }) {
	const id = await createRoom(request);
	const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
	const pages = await Promise.all(contexts.map(context => context.newPage()));
	try {
		for (let index = 0; index < pages.length; index++) {
			await join(pages[index]!, id, `Asettelu ${index + 1}`);
			await pages[index]!.getByLabel("Vähennä animaatioita").check();
			await pages[index]!.getByLabel("Opasta ensimmäisellä vuorollani").uncheck();
		}
		await startGame(pages);
		const actor = await activeOf(pages);
		const receiver = actor === pages[0] ? pages[1]! : pages[0]!;
		const initialOwnSeat = await actor.locator(".seats--around .seat:last-child").boundingBox();
		const initialFirstCard = await actor.locator(".hand-card").first().boundingBox();
		expect(initialOwnSeat).not.toBeNull();
		expect(initialFirstCard).not.toBeNull();
		expect(initialFirstCard!.y).toBeGreaterThanOrEqual(initialOwnSeat!.y + initialOwnSeat!.height + 4);
		await actor.locator(".hand-card:not(:disabled)").first().click();
		await actor.locator(".seat--targetable .seat__target").click();
		const claim = actor.locator(".claim-card").first();
		await claim.click();
		await expect(claim).toHaveAttribute("aria-pressed", "true");
		await claim.click();
		await expect(receiver.locator(".responses")).toBeVisible();
		await expect(receiver.locator(".table-routes__path")).toHaveAttribute("d", / Q /);
		const ownSeat = await receiver.locator(".seats--around .seat:last-child").boundingBox();
		const responses = await receiver.locator(".responses").boundingBox();
		const topSeat = await receiver.locator(".seats--2 .seat:first-child").boundingBox();
		const presentation = await receiver.locator(".claim-presentation").boundingBox();
		expect(ownSeat).not.toBeNull();
		expect(responses).not.toBeNull();
		expect(topSeat).not.toBeNull();
		expect(presentation).not.toBeNull();
		expect(responses!.y).toBeGreaterThanOrEqual(ownSeat!.y + ownSeat!.height + 4);
		expect(presentation!.y).toBeGreaterThanOrEqual(topSeat!.y + topSeat!.height + 4);
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("players pick their coasters in the lobby and take them to the table", async function ({ browser, request }) {
	const contexts = await Promise.all([browser.newContext(), browser.newContext({ viewport: { width: 390, height: 844 } })]);
	const [host, guest] = await Promise.all(contexts.map(context => context.newPage())) as [Page, Page];
	try {
		const id = await createRoom(request);
		await join(host, id, "Aino");
		await join(guest, id, "Benjamin");
		const choices = guest.locator(".coaster-picker__choice");
		await expect(choices).toHaveCount(20);
		await expect.poll(() => choices.locator("img").evaluateAll(images => images.every(image => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
		await guest.getByRole("button", { name: "Lasinalunen 21", exact: true }).click();
		await expect(guest.getByRole("button", { name: "Lasinalunen 21", exact: true })).toHaveAttribute("aria-pressed", "true");
		await expect(host.getByRole("button", { name: "Lasinalunen 21", exact: true })).toHaveCount(0);
		const widths = await guest.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
		expect(widths[0]).toBeLessThanOrEqual(widths[1]!);
		await startGame([host, guest]);
		for (const page of [host, guest]) { await expect(page.locator(".seat", { hasText: "Benjamin" }).locator(".player-coaster")).toHaveAttribute("data-portrait", "laura"); }
	}
	finally { for (const context of contexts) { await context.close(); } }
});
