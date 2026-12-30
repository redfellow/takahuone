import { expect, test, type Page } from "@playwright/test";
import { activeOf, closeAll, createRoom, expectNoSidewaysScroll, join, PHONE, playCard, startGame } from "./helpers";

test.afterEach(closeAll);

test("the front page offers the game, and the host picks a short match that everyone sees", async function ({ browser, request, page }) {
	await page.goto("/");
	await expect(page.locator('[src="/games/sauna/art/favicon.png"]').first()).toBeVisible();
	const room = await createRoom(request);
	const aino = await join(browser, room, "Aino");
	const eero = await join(browser, room, "Eero", PHONE);
	await expect(eero.getByRole("button", { name: /^Pikalöylyt/ })).toBeDisabled();
	await aino.getByRole("button", { name: /^Pikalöylyt/ }).click();
	await expect(eero.getByRole("button", { name: /^Pikalöylyt/ })).toHaveAttribute("aria-pressed", "true");
	await expectNoSidewaysScroll(eero);
	await startGame([aino, eero]);
	await expect(aino.getByRole("meter", { name: "Halkoja jäljellä" })).toHaveAttribute("aria-valuenow", "20");
});

test("three players: only legal claims are offered, the pause holds the next card, and a challenge turns the card face up", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages: Page[] = [await join(browser, room, "Aino"), await join(browser, room, "Eero"), await join(browser, room, "Satu", PHONE)];
	await startGame(pages);
	const watcher = await join(browser, room, "Katri");
	const first = await activeOf(pages);
	await expect(first.getByRole("group", { name: "Määrä" }).getByRole("button")).toHaveText(["1", "2", "3"]);
	await expect(first.getByRole("group", { name: "Tuoksu" }).getByRole("button")).toHaveCount(3);
	await expect(first.getByRole("button", { name: "Heitä kiukaalle" })).toBeDisabled();
	await playCard(first);

	await expect(first.locator(".claim")).toHaveCount(0);
	const second = await activeOf(pages);
	expect(second).not.toBe(first);
	const third = pages.find(page => page !== first && page !== second)!;
	for (const page of [...pages, watcher]) { await expect(page.locator(".stove__claim")).toContainText("Koivu 1"); }
	// The card's own player cannot doubt it, and a spectator gets neither cards nor buttons.
	await expect(first.getByRole("button", { name: "Väärä määrä!" })).toBeDisabled();
	await expect(watcher.locator(".hand")).toHaveCount(0);
	await expect(watcher.getByRole("group", { name: "Epäile korttia" })).toHaveCount(0);
	// During the pause the next player may already choose, and anyone may doubt.
	await expect(second.getByRole("timer")).toContainText("Seuraava saa heittää");
	await second.locator(".hand__card").first().click();
	await second.getByRole("group", { name: "Määrä" }).getByRole("button", { name: "2", exact: true }).click();
	await expect(second.getByRole("button", { name: "Heitä ja väitä: Koivu 2" })).toBeDisabled();
	await expect(second.getByRole("button", { name: "Passaa ja nosta kortti" })).toBeDisabled();
	await expect(second.getByRole("group", { name: "Määrä" }).getByRole("button")).toHaveText(["2", "3", "4", "5", "6", "7", "8", "9", "10"]);
	await expect(third.getByRole("button", { name: "Väärä tuoksu!" })).toBeEnabled();
	await second.getByRole("button", { name: "Heitä ja väitä: Koivu 2" }).click({ timeout: 6000 });

	await expect(third.locator(".stove__claim")).toContainText("Pinossa 2 korttia");
	// The countdown holds back only the next card: the doubt is still open after it.
	await expect(third.getByRole("timer")).toHaveCount(0, { timeout: 6000 });
	await expect(third.locator(".stove__answer")).toContainText("Voit vielä epäillä.");
	await third.getByRole("button", { name: "Väärä määrä!" }).click();
	for (const page of [...pages, watcher]) {
		await expect(page.locator(".reveal")).toContainText("Väite oli Koivu 2. Kortti on");
		await expect(page.locator(".reveal")).toContainText("saa 2 korttia");
		await expect(page.locator(".reveal__flip .card:not(.card--back)")).toBeVisible();
	}
	const next = await activeOf(pages);
	expect([second, third]).toContain(next);
	await expect(next.locator(".hand__card")).toHaveCount(next === second ? 7 : 8);
	// The next claim takes the place of the verdict, which shrinks to a line.
	await playCard(next);
	for (const page of [...pages, watcher]) {
		await expect(page.locator(".reveal")).toHaveCount(0);
		await expect(page.locator(".stove__previous")).toContainText("Edellinen kortti oli");
	}
	for (const page of [...pages, watcher]) { await expectNoSidewaysScroll(page); }
});

test("nothing around the card tells the verdict before the card has turned", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino", { reducedMotion: "no-preference" }), await join(browser, room, "Eero", { reducedMotion: "no-preference" })];
	await startGame(pages);
	const player = await activeOf(pages);
	const doubter = pages.find(page => page !== player)!;
	await playCard(player);
	// What the table says is read together with the heading at every change, so that no moment in between is missed.
	await doubter.evaluate(function () {
		const seen: string[] = [];
		(window as unknown as { seen: string[] }).seen = seen;
		function look(): void {
			const text = `${document.querySelector(".bath__title")!.textContent}|${document.querySelectorAll(".hand__card").length}|${[...document.querySelectorAll(".player__score")].map(score => score.textContent).join()}`;
			if (seen.at(-1) !== text) { seen.push(text); }
		}
		look();
		new MutationObserver(look).observe(document.querySelector(".bath")!, { subtree: true, childList: true, characterData: true });
	});
	await doubter.getByRole("button", { name: "Väärä määrä!" }).click();
	async function changes(): Promise<string[]> { return await doubter.evaluate(() => (window as unknown as { seen: string[] }).seen); }
	await expect.poll(async () => (await changes()).length).toBeGreaterThan(2);
	const seen = await changes();
	expect(seen[1]).toMatch(/^Kortti kääntyy…/);
	expect(seen[1]!.split("|").slice(1)).toEqual(seen[0]!.split("|").slice(1));
	expect(seen.at(-1)!.split("|")[2]).not.toBe(seen[0]!.split("|")[2]);
});

test("everybody answers a last card at the same time, and it earns a trophy", async function ({ browser, request }) {
	test.setTimeout(120000);
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino"), await join(browser, room, "Eero"), await join(browser, room, "Satu", PHONE)];
	await startGame(pages);
	// One player plays all six cards while the others pass.
	const player = await activeOf(pages);
	const others = pages.filter(page => page !== player);
	for (let card = 1; card <= 6; card++) {
		await expect(player.locator(".claim")).toBeVisible({ timeout: 15000 });
		await expect(player.getByRole("button", { name: "Passaa ja nosta kortti" })).toBeEnabled();
		await playCard(player);
		if (card === 5) { await expect(player.locator(".goal")).toContainText("Enää 1 kortti kauhaan!"); }
		if (card === 6) { break; }
		await expect(player.locator(".claim")).toHaveCount(0);
		for (let turn = 0; turn < others.length; turn++) {
			const page = await activeOf(others);
			await page.getByRole("button", { name: "Passaa ja nosta kortti" }).click({ timeout: 6000 });
			await expect(page.locator(".claim")).toHaveCount(0);
		}
	}
	for (const page of others) {
		await expect(page.locator(".bath__title")).toContainText("heitti viimeisen korttinsa. Epäiletkö?");
		await expect(page.locator(".claim")).toHaveCount(0);
	}
	await Promise.all(others.map(page => page.getByRole("button", { name: "Annan olla" }).click()));
	for (const page of pages) { await expect(page.locator(".ladle")).toContainText("sai kultaisen kauhan!+10 pistettä ja 6 korttia käteen"); }
	await expect(player.locator(".goal")).toContainText("Toinen kauha voittaa!");
	for (const page of pages) { await expect(page.getByRole("img", { name: "1 kultainen kauha", exact: true })).toBeVisible(); }
	await expect(player.locator(".hand__card")).toHaveCount(6);
	await expect(player.locator(".stove__claim")).toContainText("Tätä korttia ei voi enää epäillä.");
	for (const page of pages) { await expect(page.getByRole("group", { name: "Epäile korttia" })).toHaveCount(0); }
});

for (const [size, options] of [["a desktop", {}], ["a phone", PHONE]] as const) {
	test(`two players finish a short match on ${size}, and the host starts another`, async function ({ browser, request }) {
		test.setTimeout(120000);
		const room = await createRoom(request);
		const pages = [await join(browser, room, "Aino", options), await join(browser, room, "Eero", options)];
		const errors: string[] = [];
		for (const page of pages) { page.on("pageerror", error => errors.push(error.message)); }
		await pages[0]!.getByRole("button", { name: /^Pikalöylyt/ }).click();
		await expect(pages[1]!.getByRole("button", { name: /^Pikalöylyt/ })).toHaveAttribute("aria-pressed", "true");
		await startGame(pages);
		// Each challenge costs its loser two of the twenty cards.
		for (let left = 20; left > 0; left -= 2) {
			const page = await activeOf(pages);
			const other = pages.find(candidate => candidate !== page)!;
			await expect(page.getByRole("meter", { name: "Halkoja jäljellä" })).toHaveAttribute("aria-valuenow", String(left));
			await playCard(page);
			await other.getByRole("button", { name: left % 4 === 0 ? "Väärä tuoksu!" : "Väärä määrä!" }).click();
			await expect(page.locator(".reveal").first()).toBeVisible();
			if (left > 2) { await expect(page.getByRole("meter", { name: "Halkoja jäljellä" })).toHaveAttribute("aria-valuenow", String(left - 2)); }
		}
		for (const page of pages) {
			await expect(page.locator(".standings")).toContainText("Halot loppuivat ja kiuas sammui.");
			await expect(page.locator(".standings__title")).toContainText(/on löylymestari!|jakavat voiton!/);
			await expect(page.locator(".standings tbody tr")).toHaveCount(2);
			await expectNoSidewaysScroll(page);
		}
		// However many achievements there are, the way on stays in sight.
		await expect(pages[0]!.getByRole("button", { name: "Uudet löylyt" })).toBeInViewport({ ratio: 1 });
		await pages[0]!.getByRole("button", { name: "Uudet löylyt" }).click();
		for (const page of pages) { await expect(page.locator(".hand__card")).toHaveCount(6); }
		expect(errors).toEqual([]);
	});
}

test("computers play along and answer a person's card", async function ({ browser, request }) {
	const room = await createRoom(request);
	const aino = await join(browser, room, "Aino", PHONE);
	for (let count = 1; count <= 2; count++) {
		await aino.getByRole("button", { name: "Lisää tietokonesaunoja" }).click();
		await expect(aino.locator(".lobby__main > .lobby__players .lobby-player")).toHaveCount(1 + count);
	}
	await startGame([aino]);
	for (let turn = 0; turn < 2; turn++) {
		await expect(aino.getByRole("button", { name: "Passaa ja nosta kortti" })).toBeEnabled({ timeout: 25000 });
		const before = await aino.locator(".journal__lines li").count();
		await aino.getByRole("button", { name: "Passaa ja nosta kortti" }).click();
		await expect.poll(async () => await aino.locator(".journal__lines li").count(), { timeout: 15000 }).toBeGreaterThan(before + 1);
	}
});

for (const [size, options] of [["a desktop", {}], ["a phone", PHONE]] as const) {
	test(`the tutorial guides only the newcomer and leaves the choices usable on ${size}`, async function ({ browser, request }) {
		const room = await createRoom(request);
		const learner = await join(browser, room, "Aino", options, true);
		const other = await join(browser, room, "Eero", options);
		await startGame([learner, other]);
		const lesson = learner.locator(".lesson");
		await expect(lesson).toContainText("Tavoite: huijaa, älä jää kiinni");
		await expect(other.locator(".lesson")).toHaveCount(0);
		await expectNoSidewaysScroll(learner);
		// A lesson floats over the table, so nothing moves when it goes.
		const places = (): Promise<string> => learner.evaluate(() => JSON.stringify([...document.querySelectorAll(".bath__middle, .bath__panel, .hand__card")].map(element => element.getBoundingClientRect())));
		const before = await places();
		await learner.locator(".lesson-holder").evaluate((holder, display) => holder.style.setProperty("display", display), "none");
		expect(await places()).toBe(before);
		await learner.locator(".lesson-holder").evaluate((holder, display) => holder.style.setProperty("display", display), "");
		await lesson.getByRole("button", { name: "Selvä" }).click();
		await expect(lesson.filter({ hasText: "Tavoite: huijaa" })).toHaveCount(0);
		// The learner plays without dismissing anything, and the lesson about that choice goes away.
		if (await activeOf([learner, other]) === other) { await playCard(other); }
		await expect(learner.locator(".claim")).toBeVisible();
		await playCard(learner);
		await expect(learner.locator(".hand__card")).toHaveCount(5);
		await expect(lesson.filter({ hasText: /Aloita pino|Väitä enemmän/ })).toHaveCount(0);
	});
}
