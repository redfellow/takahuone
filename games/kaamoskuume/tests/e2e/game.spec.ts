import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { activeOf, addComputers, closeAll, createRoom, forceDice, join, startGame } from "./helpers";

test.afterEach(closeAll);

test("the front page offers the game and the lobby lets players choose a character", async function ({ browser, request, page }) {
	await page.goto("/");
	await expect(page.locator(".front-card").getByText("Kaamoskuume", { exact: true })).toBeVisible();
	const room = await createRoom(request);
	const aino = await join(browser, room, "Aino");
	const eero = await join(browser, room, "Eero");
	// The expedition grows with the group.
	await expect(aino.locator(".supplies")).toContainText("32 kultaa");
	await join(browser, room, "Satu");
	await expect(aino.locator(".supplies")).toContainText("30 soihtua");
	await expect(aino.locator(".supplies")).toContainText("40 kultaa");
	await eero.getByRole("button", { name: "Hahmo 12", exact: true }).click();
	await expect(eero.getByRole("button", { name: "Hahmo 12", exact: true })).toHaveAttribute("aria-pressed", "true");
	await expect(aino.getByRole("button", { name: "Hahmo 12", exact: true })).toHaveCount(0);
	await aino.getByRole("button", { name: "Miten pelataan?" }).click();
	await expect(aino.getByRole("dialog").getByText("Tasapelin ratkaisee", { exact: false })).toBeVisible();
});

test("two players see each other's rolls, finds and turns", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino", { reducedMotion: "no-preference" }), await join(browser, room, "Eero", { reducedMotion: "no-preference" })];
	await startGame(pages);
	const first = await activeOf(pages);
	const second = pages.find(page => page !== first)!;
	const name = first === pages[0] ? "Aino" : "Eero";

	await expect(first.getByRole("button", { name: "Nyt käännytään kämpälle!" })).toHaveCount(0);
	await expect(first.locator(".trail__space--reach")).toHaveCount(5);
	await expect(second.getByRole("heading", { name: `Vuorossa: ${name}` })).toBeVisible();
	await expect(second.locator(".turn").getByRole("button")).toHaveCount(0);

	await forceDice(request, room, [2, 3]);
	await first.getByRole("button", { name: "Lähde hankeen" }).click();
	await expect(second.locator(".dice--rolling")).toBeVisible();
	for (const page of pages) { await expect(page.getByRole("listitem", { name: `5. kulta, taso 1, ${name}, matkalla syvemmälle` })).toBeVisible(); }
	await expect(second.locator(".caption")).toContainText(`${name} heitti: 2 + 3 = 5.`);
	await expect(first.getByRole("button", { name: "Ota kulta" })).toContainText("mahtuu taskuun");
	await first.getByRole("button", { name: "Ota kulta" }).click();
	// Everyone sees the digger say something about the gold, for a moment.
	const remark = second.locator(`[data-seat="${name}"] .trail__remark`);
	await expect(remark).toBeVisible();
	await expect(remark.locator('img[src$="gold-1.webp"]')).toBeVisible();
	await expect(remark).toHaveCount(0, { timeout: 8000 });
	await expect(second.getByRole("listitem", { name: `5. tyhjä kuoppa, ${name}, matkalla syvemmälle` })).toBeVisible();
	await expect(second.getByRole("img", { name: "Kantaa: 1 kulta: kulta, taso 1" })).toBeVisible();

	// The second player jumps over the first, and then the first turns back with the gold that fits in a pocket.
	await forceDice(request, room, [2, 3]);
	await (await activeOf(pages)).getByRole("button", { name: "Lähde hankeen" }).click();
	await second.getByRole("button", { name: "En ota" }).click();
	await expect.poll(() => activeOf(pages).then(page => page === first)).toBe(true);
	await expect(first.locator(".turn")).not.toContainText("paloi");
	await expect(first.locator(".throw")).toContainText("2–6");
	await expect(first.getByRole("region", { name: "Kuormasi" })).toContainText("soihtua jokaisen vuoron alussa");
	await expect(first.getByRole("meter", { name: "Soihtuja" })).toHaveAttribute("aria-valuenow", "25");
	await forceDice(request, room, [3, 3]);
	await first.getByRole("button", { name: "Nyt käännytään kämpälle!" }).click();
	for (const page of pages) { await expect(page.locator(".caption")).toContainText(`${name} toi kämpälle: 1 kulta.`); }
});

test("a second piece of gold costs a torch and a step, and the next expedition brings a beanie", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino"), await join(browser, room, "Eero")];
	await startGame(pages);
	for (const name of ["Lähde hankeen", "Lähde hankeen", "Syvemmälle!", "Syvemmälle!"]) {
		const page = await activeOf(pages);
		await forceDice(request, room, [3, 3]);
		await page.getByRole("button", { name }).click();
		const take = page.getByRole("button", { name: "Ota kulta" });
		if (name === "Syvemmälle!") { await expect(take).toContainText("joka vuoro −1 soihtu ja −1 askel"); }
		await take.click();
		await expect(take).toHaveCount(0);
	}
	const page = await activeOf(pages);
	await expect(page.locator(".turn")).toContainText("Vuoron alussa paloi 1 soihtu.");
	await expect(page.locator(".throw")).toContainText("1–5");
	await expect(page.getByRole("meter", { name: "Soihtuja" })).toHaveAttribute("aria-valuenow", "24");
	await expect(page.locator(".trail__hat")).toHaveCount(0);

	await expect(async function () {
		for (const each of pages) {
			const homewards = each.locator(".turn--mine").getByRole("button", { name: /kämpälle|^En ota|^Pidän/ });
			if (await homewards.count() === 0) { continue; }
			await forceDice(request, room, [3, 3]);
			await homewards.first().click({ timeout: 1000 });
		}
		await expect(pages[0]!.getByRole("heading", { name: "Retki 1 on ohi" })).toBeVisible({ timeout: 300 });
	}).toPass({ timeout: 25000 });
	for (const each of pages) { await each.getByRole("dialog").getByRole("button", { name: "Jatketaan" }).click(); }
	for (const each of pages) {
		await expect(each.locator(".camp__status").getByRole("img", { name: "Pipa: +1 askel joka heittoon." })).toBeVisible();
		await expect(each.locator(".trail__hat")).toHaveCount(2);
		await expect(each.locator(".throw")).toContainText("3–7");
	}
});

test("the tutorial teaches a newcomer step by step, and the lobby remembers who has played", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino", {}, true), await join(browser, room, "Eero", {}, true)];
	const choice = { name: "Opasta minua pelin aikana" };
	for (const page of pages) {
		await expect(page.locator(".quick-rules")).toHaveAttribute("open", "");
		await expect(page.getByRole("checkbox", choice)).toBeChecked();
	}
	await pages[1]!.getByRole("checkbox", choice).uncheck();
	await startGame(pages);
	await expect(pages[0]!.locator(".lesson")).toContainText("Tavoite: kultaa kämpälle");
	await expect(pages[1]!.locator(".lesson")).toHaveCount(0);
	await pages[0]!.getByRole("button", { name: "Selvä" }).click();
	let learner = await activeOf(pages);
	if (learner !== pages[0]) {
		await expect(pages[0]!.locator(".lesson")).toHaveCount(0);
		await forceDice(request, room, [1, 1]);
		await learner.getByRole("button", { name: "Lähde hankeen" }).click();
		await learner.getByRole("button", { name: "En ota" }).click();
		learner = pages[0]!;
	}
	// A lesson about a choice goes away when the choice has been made.
	await expect(learner.locator(".lesson")).toContainText("Heitä ja lähde hankeen");
	await forceDice(request, room, [3, 2]);
	await learner.getByRole("button", { name: "Lähde hankeen" }).click();
	await expect(learner.locator(".lesson")).toContainText("Ota kulta");
	await learner.getByRole("button", { name: "Lopeta opastus" }).click();
	await expect(learner.locator(".lesson")).toHaveCount(0);

	// A match cut short does not count as played, but the choice to stop the tutorial stays.
	await learner.reload();
	await expect(learner.locator(".camp")).toBeVisible();
	await expect(learner.locator(".lesson")).toHaveCount(0);
});

/** Both players dig deeper and take whatever they can, until the torches are out. */
async function digUntilWolves(request: APIRequestContext, room: string, pages: readonly Page[]): Promise<void> {
	for (let action = 0; action < 80; action++) {
		if (await pages[0]!.locator(".wolves").isVisible()) { return; }
		const page = await activeOf(pages);
		if (await page.getByRole("button", { name: "Hautaa", exact: true }).isVisible()) { return; }
		const roll = page.getByRole("button", { name: /^(Lähde hankeen|Syvemmälle!)$/ });
		if (await roll.isVisible()) { await forceDice(request, room, [3, 3]); await roll.click(); }
		else { await page.getByRole("button", { name: /^(Ota|Pidän)/ }).click(); }
		await expect(page.locator(".turn--mine .button--primary:enabled").or(page.locator(".turn:not(.turn--mine)")).or(page.locator(".wolves")).first()).toBeVisible();
	}
	throw new Error("The torches never ran out");
}

/** Records in the page what the attack shows. Its parts are brief, and a check on a busy machine can come too late for them. */
async function recordAttack(page: Page): Promise<() => Promise<{ wolves: number; bursts: number; warningShare: number }>> {
	const record = await page.evaluateHandle(function () {
		const seen = { wolves: 0, bursts: 0, warningShare: 0 };
		new MutationObserver(function () {
			const warning = document.querySelector(".wolves");
			const scene = document.querySelector(".trail__scene");
			seen.wolves = Math.max(seen.wolves, document.querySelectorAll(".trail__wolf").length);
			seen.bursts = Math.max(seen.bursts, document.querySelectorAll(".trail__snow-burst").length);
			if (warning && scene) { seen.warningShare = Math.max(seen.warningShare, warning.getBoundingClientRect().height / scene.getBoundingClientRect().height); }
		}).observe(document.body, { childList: true, subtree: true });
		return seen;
	});
	return () => record.jsonValue();
}

test("the wolves come when the torches run out, and the caught players bury their gold", async function ({ browser, request }) {
	test.setTimeout(240000);
	const room = await createRoom(request);
	// Aino watches the attack, and Eero has chosen reduced motion and only gets the warning.
	const pages = [await join(browser, room, "Aino", { reducedMotion: "no-preference" }), await join(browser, room, "Eero")];
	await startGame(pages);
	const [attack, stillAttack] = [await recordAttack(pages[0]!), await recordAttack(pages[1]!)];
	// Without the animations Eero's table is ahead of Aino's, so his warning is awaited from the start.
	const warned = expect(pages[1]!.locator(".wolves")).toContainText("Sudet hyökkäävät!", { timeout: 200000 });
	await digUntilWolves(request, room, pages);
	await expect(pages[0]!.locator(".wolves")).toContainText("Sudet hyökkäävät!");
	await expect(pages[0]!.locator(".wolves")).toHaveCount(0, { timeout: 15000 });
	// A pack came, the snow hid each of the caught, and the warning stayed in the sky.
	const seen = await attack();
	// A wolf for each of the two, and two that watch from the forest's edge.
	expect(seen).toMatchObject({ wolves: 4, bursts: 2 });
	expect(seen.warningShare).toBeGreaterThan(0);
	expect(seen.warningShare).toBeLessThan(0.5);
	expect(await stillAttack()).toMatchObject({ wolves: 0, bursts: 0 });
	await warned;
	for (let burials = 0; burials < 2; burials++) {
		const results = pages[0]!.getByRole("heading", { name: "Retki 1 on ohi" });
		const burying = pages.map(page => page.getByRole("button", { name: "Hautaa", exact: true }));
		await expect(results.or(burying[0]!).first().or(pages[0]!.getByText("hautaa kultaansa")).first()).toBeVisible();
		if (await results.isVisible()) { break; }
		const page = await activeOf(pages);
		while (await page.locator(".turn__piece:enabled").count()) { await page.locator(".turn__piece:enabled").last().click(); }
		await page.getByRole("button", { name: "Hautaa", exact: true }).click();
		await expect(page.getByRole("button", { name: "Hautaa", exact: true })).toHaveCount(0);
	}
	for (const page of pages) {
		const dialog = page.getByRole("dialog");
		await expect(dialog).toContainText("Retki 1 on ohi");
		await expect(dialog.getByText(/^Sudet veivät:/)).toHaveCount(2);
		await expect(dialog.locator(".prospector--caught")).toHaveCount(2);
		await expect(dialog.getByRole("heading")).toHaveClass(/results__title--lost/);
		await dialog.getByRole("button", { name: "Jatketaan" }).click();
		await expect(page.locator(".camp__expedition")).toHaveText("Retki 2/3");
		await expect(page.getByRole("meter", { name: "Soihtuja" })).toHaveAttribute("aria-valuenow", "25");
		await expect(page.getByRole("listitem", { name: /kätkö, 3 kultaa/ }).first()).toBeVisible();
		// Back at the cabin both are crossed out, on the trail and on their cards.
		await expect(page.locator(".trail .prospector--caught")).toHaveCount(2);
		await expect(page.locator(".digger .prospector--caught")).toHaveCount(2);
		await expect(page.locator(".digger").getByText("Sudet yllättivät")).toHaveCount(2);
	}
	// The one who leaves for the next expedition is crossed out no more.
	const leaving = await activeOf(pages);
	await leaving.locator(".turn--mine .button--primary:enabled").first().click();
	for (const page of pages) {
		await expect(page.locator(".trail .prospector--caught")).toHaveCount(1);
		await expect(page.locator(".digger .prospector--caught")).toHaveCount(1);
	}
});

test("a match against computers is played to its end on a phone without sideways scrolling, and again", async function ({ browser, request }, testInfo) {
	const problems: string[] = [];
	const room = await createRoom(request);
	const page = await join(browser, room, "Aino", { viewport: { width: 375, height: 740 } });
	page.on("console", function (message) { if (message.type() === "error") { problems.push(message.text()); } });
	page.on("pageerror", error => problems.push(error.message));
	async function expectToFit(): Promise<void> { expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0); }
	await addComputers(page, 3);
	await expectToFit();
	await startGame([page]);
	let checked = false;
	for (let action = 0; action < 300 && !await page.locator(".standings").isVisible(); action++) {
		const next = page.getByRole("button", { name: "Jatketaan" }).or(page.locator(".turn--mine .button:enabled")).or(page.locator(".standings"));
		await expect(next.first()).toBeVisible({ timeout: 15000 });
		const resume = page.getByRole("button", { name: "Jatketaan" });
		if (await resume.isVisible()) {
			const brought = await page.locator(".results__gold").count() > 0;
			await expect(page.locator(".results__title")).toHaveClass(brought ? /--home/ : /--lost/);
			await expect(resume).toBeInViewport();
			await resume.click();
			continue;
		}
		if (await page.locator(".standings").isVisible()) { break; }
		if (!checked) {
			checked = true;
			await expectToFit();
			await expect(page.locator(".turn--mine .button--primary")).toBeInViewport();
			await expect(page.locator(".trail__digger--mine .trail__pin")).toBeInViewport();
		}
		const load = await page.locator(".digger--mine .digger__load .nugget").count();
		const home = page.getByRole("button", { name: "Nyt käännytään kämpälle!" });
		const choice = load >= 2 && await home.isVisible() ? home : page.locator(".turn--mine .button:enabled").first();
		await choice.click({ timeout: 2000 }).catch(function (error: unknown) {
			// Choices may go away between looking and clicking; the next round looks again.
			if (!(error instanceof Error && error.name === "TimeoutError")) { throw error; }
		});
	}
	await expect(page.locator(".standings__title")).toContainText(/kultakuningas|jakavat voiton/);
	await expect(page.locator(".standings__table tbody tr")).toHaveCount(4);
	// The standings have the points, so the players are not listed a second time.
	await expect(page.locator(".diggers")).toHaveCount(0);
	await expect(page.locator(".trail")).toHaveCount(0);
	await expectToFit();
	// However many achievements there are, the host can start again without scrolling past them.
	await page.evaluate(() => scrollTo(0, 0));
	await expect(page.getByRole("button", { name: "Uusi kultaretki" })).toBeInViewport({ ratio: 1 });
	await page.screenshot({ path: testInfo.outputPath("standings-phone.png") });
	await page.setViewportSize({ width: 2800, height: 1400 });
	await expectToFit();
	await page.screenshot({ path: testInfo.outputPath("standings-big.png") });
	await page.setViewportSize({ width: 375, height: 740 });
	expect(problems).toEqual([]);
	await page.getByRole("button", { name: "Uusi kultaretki" }).click();
	await expect(page.locator(".camp__expedition")).toHaveText("Retki 1/3");
});

test("the viewer can zoom and drag the landscape and hand the camera back", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino"), await join(browser, room, "Eero")];
	await startGame(pages);
	const page = pages[0]!;
	const scene = page.locator(".trail__scene");
	async function zoom(): Promise<number> { return Number(await scene.evaluate(element => element.style.getPropertyValue("--zoom"))); }
	const follow = page.getByRole("button", { name: "Seuraa kaivajia" });
	await expect.poll(zoom).toBeGreaterThan(0);
	const before = await zoom();
	await expect(follow).toHaveCount(0);

	await scene.hover();
	await page.mouse.wheel(0, 600);
	await expect.poll(zoom).toBeLessThan(before);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
	await follow.click();
	await expect.poll(zoom).toBeCloseTo(before, 3);

	const space = page.getByRole("listitem", { name: /^6\. / });
	const left = (await space.boundingBox())!.x;
	const box = (await scene.boundingBox())!;
	await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.9);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.6 - 120, box.y + box.height * 0.9, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await space.boundingBox())!.x).toBeLessThan(left - 80);
	await page.getByRole("button", { name: "Lähennä" }).click();
	await expect.poll(zoom).toBeGreaterThan(before);
	await follow.click();
	await expect(follow).toHaveCount(0);
});

test("the table fills the window, keeps the board steady from turn to turn, and grows on a big screen", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino", { viewport: { width: 1870, height: 930 } }), await join(browser, room, "Eero")];
	await startGame(pages);
	const page = pages[0]!;
	const scene = page.locator(".trail__scene");
	function measure(): Promise<{ zoom: string; beside: number; sideways: number; down: number; board: number }> {
		return page.evaluate(function () {
			const camp = document.querySelector(".camp")!;
			const { scrollWidth, scrollHeight } = document.documentElement;
			return {
				zoom: getComputedStyle(camp).zoom,
				beside: Math.round(innerWidth - camp.getBoundingClientRect().width),
				sideways: scrollWidth - innerWidth,
				down: scrollHeight - innerHeight,
				board: Math.round(document.querySelector(".trail__scene")!.getBoundingClientRect().height),
			};
		});
	}
	const before = await measure();
	expect(before).toMatchObject({ zoom: "1", beside: 0, sideways: 0, down: 0 });
	expect(before.board).toBeGreaterThan(450);
	const first = await activeOf(pages);
	await first.getByRole("button", { name: "Lähde hankeen" }).click();
	await expect(first.locator(".turn--mine.turn--dig")).toBeVisible();
	expect(await measure()).toEqual(before);

	await page.setViewportSize({ width: 2800, height: 1400 });
	const big = await measure();
	expect(big).toMatchObject({ zoom: "1.4", beside: 0, sideways: 0, down: 0 });
	expect(big.board).toBeGreaterThan(before.board * 1.4);
	// The landscape follows the pointer also when the table is zoomed.
	const space = page.getByRole("listitem", { name: /^6\. / });
	const box = (await scene.boundingBox())!;
	const y = box.y + box.height * 0.9;
	await page.mouse.move(box.x + box.width * 0.7, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.6, y, { steps: 4 });
	await expect(page.getByRole("button", { name: "Seuraa kaivajia" })).toBeVisible();
	const left = (await space.boundingBox())!.x;
	await page.mouse.move(box.x + box.width * 0.6 - 200, y, { steps: 4 });
	await expect.poll(async () => Math.abs(left - (await space.boundingBox())!.x - 200)).toBeLessThan(3);
	await page.mouse.up();
});

test("a tap on the landscape and a scroll past it leave the camera with the game", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino"), await join(browser, room, "Eero", { viewport: { width: 390, height: 740 }, hasTouch: true })];
	await startGame(pages);
	const [desktop, phone] = pages as [Page, Page];
	const box = (await desktop.locator(".trail__scene").boundingBox())!;
	await desktop.mouse.move(box.x + 300, box.y + 80);
	await desktop.mouse.down();
	await desktop.mouse.move(box.x + 303, box.y + 82);
	await desktop.mouse.up();
	await expect(desktop.getByRole("button", { name: "Seuraa kaivajia" })).toHaveCount(0);

	const scene = (await phone.locator(".trail__scene").boundingBox())!;
	const touch = await phone.context().newCDPSession(phone);
	await touch.send("Input.synthesizeScrollGesture", { x: 200, y: scene.y + scene.height / 3, yDistance: -150, gestureSourceType: "touch" });
	expect(await phone.evaluate(() => window.scrollY)).toBeGreaterThan(100);
	await expect(phone.getByRole("button", { name: "Seuraa kaivajia" })).toHaveCount(0);
});

test("a player who lost the connection goes straight to the present, and an aborted match is not celebrated", async function ({ browser, request }) {
	test.setTimeout(90000);
	const room = await createRoom(request);
	const host = await join(browser, room, "Aino");
	const sleeper = await join(browser, room, "Eero", { reducedMotion: "no-preference" });
	let asleep = false;
	const sockets: (() => Promise<void>)[] = [];
	await sleeper.route("**/socket.io/**", route => asleep ? route.abort() : route.continue());
	await sleeper.routeWebSocket(/socket\.io/, function (socket) {
		if (asleep) { void socket.close(); return; }
		const server = socket.connectToServer();
		sockets.push(async function () { await socket.close(); await server.close(); });
	});
	await sleeper.addInitScript(function () {
		const create = AudioContext.prototype.createOscillator;
		AudioContext.prototype.createOscillator = function () { document.documentElement.dataset.tones = `${tones() + 1}`; return create.call(this); };
		function tones(): number { return Number(document.documentElement.dataset.tones ?? 0); }
	});
	await sleeper.reload();
	await startGame([host, sleeper]);

	asleep = true;
	for (const close of sockets) { await close(); }
	await expect(host.locator(".digger", { hasText: "Eero" })).toContainText("Yhteys poikki");
	for (let acted = 0; acted < 12;) {
		const skip = host.getByRole("button", { name: "Ohita vuoro" });
		const act = host.locator(".turn--mine .button--primary:enabled").first();
		await expect(act.or(skip).first()).toBeVisible();
		if (await act.isVisible()) { await act.click(); acted++; }
		else { await skip.click(); await host.getByRole("dialog").locator(".button--danger").click(); await expect(act).toBeVisible(); }
	}
	asleep = false;
	await expect(host.locator(".digger", { hasText: "Eero" })).not.toContainText("Yhteys poikki", { timeout: 20000 });
	await expect(sleeper.locator(".caption")).toHaveText((await host.locator(".caption").textContent())!, { timeout: 1500 });
	await expect(sleeper.locator(".torches__count")).toHaveText((await host.locator(".torches__count").textContent())!);

	await sleeper.waitForTimeout(500);
	const tones = await sleeper.locator("html").getAttribute("data-tones");
	await host.getByRole("button", { name: "Lopeta peli" }).click();
	await host.getByRole("dialog").locator(".button--danger").click();
	await expect(sleeper.locator(".standings__title")).toContainText("Retki jäi kesken.");
	await sleeper.waitForTimeout(300);
	expect(await sleeper.locator("html").getAttribute("data-tones")).toBe(tones);
});
