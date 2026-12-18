import { test, expect, type Page } from "@playwright/test";
import { activeOf, choose, createRoom, forceDice, join, MOTION, playTurn, rollWith, startGame } from "./helpers";

/** The character positions where `selector`'s first text wraps onto a new line. */
async function lineBreaks(page: Page, selector: string): Promise<{ text: string; breaks: number[] }[]> {
	return page.locator(selector).evaluateAll(function (elements) {
		return elements.map(function (element) {
			const text = element.firstChild as Text;
			const range = document.createRange();
			const breaks: number[] = [];
			let top = -1;
			for (let index = 0; index < text.length; index++) {
				range.setStart(text, index);
				range.setEnd(text, index + 1);
				// A character right after a wrap reports a box from the end of the old line too; its last box is where it is drawn.
				const rects = range.getClientRects();
				const rect = rects[rects.length - 1];
				if (!rect || rect.width === 0) { continue; }
				if (top >= 0 && rect.top > top + 2) { breaks.push(index); }
				top = rect.top;
			}
			return { text: text.data, breaks };
		});
	});
}
/** A line may start only at or after a space, or after a hyphen or a marked soft hyphen (\u00AD). */
function wrapsBetweenWords({ text, breaks }: { text: string; breaks: number[] }): boolean {
	return breaks.every(index => text[index] === " " || [" ", "-", "\u00AD"].includes(text[index - 1] ?? ""));
}
/** Hands the turn to `page`'s player by letting the other player bank one move first. */
async function turnTo(page: Page, other: Page, request: Parameters<typeof playTurn>[0], roomId: string): Promise<void> {
	if (await activeOf([page, other]) === other) {
		await playTurn(request, other, roomId, [[[1, 2, 3, 4], "3 ja 7"]]);
		await other.getByRole("button", { name: "Taksi!", exact: true }).click();
	}
	await expect(page.locator(".table--my-turn")).toBeVisible();
}

test("pub names wrap only between words in options and at marked syllables on signs", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino", { width: 1024, height: 768 });
	const guest = await join(browser, roomId, "Benjamin", { width: 375, height: 812 });
	try {
		await startGame([host.page, guest.page]);
		await turnTo(host.page, guest.page, request, roomId);
		await rollWith(request, host.page, roomId, [1, 3, 2, 5], "first");
		await expect(host.page.locator(".options--armed")).toBeVisible();
		const option = await lineBreaks(host.page, ".turn-controls__live .option__pub");
		expect(option.some(name => name.text === "Salhojankadun Pub")).toBe(true);
		for (const name of option) { expect(wrapsBetweenWords(name), JSON.stringify(name)).toBe(true); }
		for (const page of [host.page, guest.page]) {
			for (const sign of await lineBreaks(page, ".pub__name")) { expect(wrapsBetweenWords(sign), JSON.stringify(sign)).toBe(true); }
		}
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("the phone board stays above the open options and the desktop board fills the window", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const phone = await join(browser, roomId, "Puhelin", { width: 375, height: 812 });
	const laptop = await join(browser, roomId, "Kone", { width: 1280, height: 800 });
	try {
		await startGame([phone.page, laptop.page]);
		async function emptyBelowControls(page: Page): Promise<{ empty: number; overflow: number }> {
			return page.evaluate(function () {
				const controls = document.querySelector(".turn-controls")!.getBoundingClientRect();
				const footer = document.querySelector(".app__footer")!.getBoundingClientRect();
				return { empty: footer.top - controls.bottom, overflow: document.documentElement.scrollHeight - innerHeight };
			});
		}
		await expect.poll(async () => (await emptyBelowControls(laptop.page)).empty).toBeLessThanOrEqual(32);
		expect((await emptyBelowControls(laptop.page)).overflow).toBeLessThanOrEqual(0);

		await turnTo(phone.page, laptop.page, request, roomId);
		// Six options: every pairing of 1, 2, 4, 6 gives two one-pub choices.
		await rollWith(request, phone.page, roomId, [1, 2, 4, 6], "first");
		await expect(phone.page.locator(".options--armed")).toBeVisible();
		await expect.poll(async function () {
			return phone.page.evaluate(function () {
				const panel = document.querySelector(".turn-controls")!.getBoundingClientRect().top;
				return Math.max(...[...document.querySelectorAll(".pub__rounds")].map(lane => lane.lastElementChild!.getBoundingClientRect().bottom)) - panel;
			});
		}).toBeLessThanOrEqual(0);
		await choose(phone.page, "7 ja 6");
		await expect.poll(async () => (await emptyBelowControls(laptop.page)).empty).toBeLessThanOrEqual(32);
		expect((await emptyBelowControls(laptop.page)).overflow).toBeLessThanOrEqual(0);
	}
	finally { await phone.context.close(); await laptop.context.close(); }
});

test("the confirm button a touch tap adds leaves the board size alone", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const phone = await join(browser, roomId, "Puhelin", { width: 360, height: 640 }, { hasTouch: true, isMobile: true });
	const desktop = await join(browser, roomId, "Kone");
	async function heights(page: Page): Promise<readonly number[]> {
		return await page.evaluate(() => [".board", ".turn-controls"].map(selector => document.querySelector(selector)!.getBoundingClientRect().height));
	}
	try {
		await startGame([phone.page, desktop.page]);
		await turnTo(phone.page, desktop.page, request, roomId);
		const before = await heights(phone.page);
		const desktopBefore = await heights(desktop.page);
		// Three pairings that each offer two picks: the tallest set, to which the tap adds the confirm button.
		await rollWith(request, phone.page, roomId, [1, 1, 6, 6], "first");
		await choose(phone.page, "2 ja 12");
		await rollWith(request, phone.page, roomId, [1, 3, 4, 5], "Vielä yhdet!");
		await expect(phone.page.locator(".options--armed")).toBeVisible();
		await expect(phone.page.locator(".turn-controls__live .option")).toHaveCount(3);
		await expect(phone.page.locator(".turn-controls__live [data-option]")).toHaveCount(6);
		await phone.page.locator(".turn-controls__live [data-option]").first().tap();
		await expect(phone.page.locator(".options__confirm")).toBeVisible();
		expect(await heights(phone.page)).toEqual(before);
		// A mouse never sees the confirm button, so it keeps no room for one.
		expect(await desktop.page.locator(".turn-controls__sizer-confirm").first().isVisible()).toBe(false);
		expect(await heights(desktop.page)).toEqual(desktopBefore);
	}
	finally { await phone.context.close(); await desktop.context.close(); }
});

test("a touch player previews both cells of a double and confirms separately", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const phone = await join(browser, roomId, "Puhelin", { width: 360, height: 640 }, { hasTouch: true, isMobile: true });
	const desktop = await join(browser, roomId, "Kone");
	try {
		await startGame([phone.page, desktop.page]);
		await turnTo(phone.page, desktop.page, request, roomId);
		await rollWith(request, phone.page, roomId, [6, 4, 5, 5], "first");
		await expect(phone.page.locator(".options--armed")).toBeVisible();

		const double = phone.page.getByRole("button", { name: /^10 ja 10:/ });
		// 6+5 with 4+5 comes up twice, once for each 5, so that move has two boxes.
		const other = phone.page.getByRole("button", { name: /^11 ja 9:/ }).first();
		const confirm = phone.page.getByRole("button", { name: "Vahvista valinta", exact: true });
		const steps = phone.page.locator(".pub--10 .pub__round--preview");
		await double.tap();
		await double.tap();
		await expect(double).toHaveAttribute("aria-pressed", "true");
		await expect(steps).toHaveCount(2);
		await expect(steps.first()).toHaveAttribute("data-round", "2");
		await expect(steps.last()).toHaveAttribute("data-round", "1");
		await expect(steps.first()).toContainText("+2");
		await expect(steps.last()).toContainText("+1");
		await expect(phone.page.getByRole("button", { name: "Taksi!", exact: true })).toHaveCount(0);
		await expect(desktop.page.locator(".pub__round--preview")).toHaveCount(0);

		await other.tap();
		await expect(steps).toHaveCount(0);
		await expect(phone.page.locator(".pub__round--preview")).toHaveCount(2);
		await double.tap();
		await expect(confirm).toBeInViewport({ ratio: 1 });
		await expect(steps.last()).toBeInViewport();
		const lastLanding = await steps.last().boundingBox();
		const panel = await phone.page.locator(".turn-controls").boundingBox();
		expect(lastLanding!.y + lastLanding!.height).toBeLessThan(panel!.y);

		await confirm.tap();
		await expect(steps).toHaveCount(0);
		await expect(phone.page.locator(".pub--10 [data-round='2'] .pint")).toBeVisible();
		await expect(desktop.page.locator(".pub--10 [data-round='2'] .pint")).toBeVisible();

		await rollWith(request, phone.page, roomId, [6, 4, 5, 5], "Vielä yhdet!");
		await expect(phone.page.locator(".options--armed")).toBeVisible();
		await expect(confirm).toHaveCount(0);
		await double.tap();
		await expect(steps.first()).toHaveAttribute("data-round", "4");
		await expect(steps.last()).toHaveAttribute("data-round", "3");
		await expect(phone.page.locator(".pub--10 [data-round='2'] .pint:not(.pint--preview)")).toBeVisible();
	}
	finally { await phone.context.close(); await desktop.context.close(); }
});

test("the board keeps its size through a turn and the turn buttons sit centred", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const phone = await join(browser, roomId, "Puhelin", { width: 375, height: 812 });
	const laptop = await join(browser, roomId, "Kone", { width: 1280, height: 800 });
	try {
		await startGame([phone.page, laptop.page]);
		async function sizes(page: Page): Promise<number[]> {
			return page.evaluate(function () {
				return [".board", ".pub__round", ".turn-controls"].map(selector => Math.round(document.querySelector(selector)!.getBoundingClientRect().height));
			});
		}
		const pages = [phone.page, laptop.page];
		for (const active of pages) {
			const other = active === phone.page ? laptop.page : phone.page;
			await turnTo(active, other, request, roomId);
			await expect.poll(async () => (await sizes(active)).join()).toBe((await sizes(active)).join());
			const before = await Promise.all(pages.map(sizes));
			await rollWith(request, active, roomId, [1, 2, 4, 6], "first");
			await expect(active.locator(".options--armed")).toBeVisible();
			expect(await Promise.all(pages.map(sizes))).toEqual(before);
			await choose(active, "7 ja 6");
			expect(await Promise.all(pages.map(sizes))).toEqual(before);
			const centred = await active.evaluate(function () {
				const panel = document.querySelector(".turn-controls__body")!.getBoundingClientRect();
				const buttons = document.querySelector(".turn-controls__decide")!.getBoundingClientRect();
				return Math.abs((buttons.left + buttons.right) / 2 - (panel.left + panel.right) / 2) / panel.width;
			});
			expect(centred).toBeLessThan(0.1);
			await active.getByRole("button", { name: "Taksi!", exact: true }).click();
			await expect(other.locator(".table--my-turn")).toBeVisible();
			expect(await Promise.all(pages.map(sizes))).toEqual(before);
		}
	}
	finally { await phone.context.close(); await laptop.context.close(); }
});

test("a claimed pub keeps its lane clear and its owner's long name on one line", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const owner = await join(browser, roomId, "ClaudeTestiClaude");
	const other = await join(browser, roomId, "Kone");
	try {
		await startGame([owner.page, other.page]);
		await turnTo(owner.page, other.page, request, roomId);
		await playTurn(request, owner.page, roomId, [[[1, 1, 1, 1], "2 ja 2"], [[1, 1, 3, 4], "2 ja 7"]]);
		await owner.page.getByRole("button", { name: "Taksi!", exact: true }).click();
		for (const page of [owner.page, other.page]) {
			await expect(page.locator(".pub--2.pub--regular")).toBeVisible();
			await expect(page.locator(".pub--2 .pub__rounds .coaster")).toHaveCount(0);
			await expect(page.locator(".pub--2 .pub__sign .pub__pin")).toBeVisible();
			const name = page.locator(".pub--2 .pub__owner-name");
			await expect(name).toHaveAttribute("title", "ClaudeTestiClaude");
			await expect(page.locator(".pub--2 .pub__regular")).toContainText("ClaudeTestiClaude");
			const lines = await name.evaluate(element => Math.round(element.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(element).lineHeight)));
			expect(lines).toBe(1);
		}
	}
	finally { await owner.context.close(); await other.context.close(); }
});

test("a night opens with the whole board in view on phones, however far down the lobby was scrolled", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const touch = { hasTouch: true, isMobile: true };
	const small = await join(browser, roomId, "Aino", { width: 360, height: 640 }, touch);
	const tall = await join(browser, roomId, "Pekka", { width: 390, height: 844 }, touch);
	try {
		for (const page of [small.page, tall.page]) {
			// "Olen valmis" sits under the portrait and drink pickers, so tapping it scrolls the lobby down.
			const ready = page.getByRole("button", { name: "Olen valmis" });
			// "Olen valmis" stays on screen, so scroll the lobby down by hand.
			await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
			expect(await page.evaluate(() => scrollY)).toBeGreaterThan(300);
			await ready.tap();
		}
		for (const page of [small.page, tall.page]) {
			await expect(page.locator(".board")).toBeVisible();
			// The tallest sign, Plevna's, starts inside the screen, and the turn panel's top is in view below the board.
			await expect.poll(async () => (await page.locator(".pub--7 .pub__sign").boundingBox())!.y).toBeGreaterThanOrEqual(0);
			const board = (await page.locator(".board").boundingBox())!;
			expect(board.y).toBeLessThan(20);
			expect((await page.locator(".turn-controls").boundingBox())!.y).toBeLessThan(page.viewportSize()!.height);
		}
	}
	finally { await small.context.close(); await tall.context.close(); }
});

test("coasters flying off a claimed pub never widen a phone page", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const phone = { width: 390, height: 844 };
	const touch = { ...MOTION, hasTouch: true, isMobile: true };
	const aino = await join(browser, roomId, "Aino", phone, touch);
	const pekka = await join(browser, roomId, "Pekka", phone, touch);
	try {
		await startGame([aino.page, pekka.page]);
		const first = await activeOf([aino.page, pekka.page]);
		const second = first === aino.page ? pekka.page : aino.page;
		// The rival's pint waits in pub 12, at the board's right edge.
		await playTurn(request, first, roomId, [[[6, 6, 1, 2], "12 ja 3"]]);
		await first.getByRole("button", { name: "Taksi!", exact: true }).tap();
		await expect(second.locator(".table--my-turn")).toBeVisible();
		await playTurn(request, second, roomId, [[[6, 6, 6, 6], "12 ja 12"], [[6, 6, 6, 6], "12"]]);
		// Every frame of the claim is measured, since the coasters fly off and vanish within a second.
		for (const page of [first, second]) {
			await page.evaluate(function () {
				const page = window as unknown as { widest: number };
				page.widest = 0;
				function measure(): void {
					page.widest = Math.max(page.widest, document.documentElement.scrollWidth - innerWidth);
					requestAnimationFrame(measure);
				}
				measure();
			});
		}
		await second.getByRole("button", { name: "Taksi!", exact: true }).tap();
		await expect(first.locator(".pub--12 .coaster--flying")).not.toHaveCount(0);
		await expect(first.locator(".pub--12 .coaster--flying")).toHaveCount(0);
		for (const page of [first, second]) {
			expect(await page.evaluate(() => (window as unknown as { widest: number }).widest)).toBe(0);
		}
	}
	finally { await aino.context.close(); await pekka.context.close(); }
});

test("the first regular pub leaves the board size alone", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const owner = await join(browser, roomId, "Kone");
	const phone = await join(browser, roomId, "Puhelin", { width: 360, height: 640 }, { hasTouch: true, isMobile: true });
	async function board(page: Page): Promise<number> {
		return await page.locator(".board").evaluate(element => element.getBoundingClientRect().height);
	}
	try {
		await startGame([owner.page, phone.page]);
		await turnTo(owner.page, phone.page, request, roomId);
		const before = [await board(owner.page), await board(phone.page)];
		await playTurn(request, owner.page, roomId, [[[1, 1, 1, 1], "2 ja 2"], [[1, 1, 3, 4], "2 ja 7"]]);
		await owner.page.getByRole("button", { name: "Taksi!", exact: true }).click();
		for (const page of [owner.page, phone.page]) { await expect(page.locator(".pub--2 .pub__regular")).toBeVisible(); }
		expect([await board(owner.page), await board(phone.page)]).toEqual(before);
		// The owner's tab stays inside the board, above the turn panel.
		for (const page of [owner.page, phone.page]) {
			const tab = await page.locator(".pub--2 .pub__regular").boundingBox();
			const frame = await page.locator(".board").boundingBox();
			expect(tab!.y + tab!.height).toBeLessThanOrEqual(frame!.y + frame!.height);
		}
	}
	finally { await owner.context.close(); await phone.context.close(); }
});

interface Feel { animations: Record<string, number>; sounds: string[]; vibrations: unknown[] }
/** Records the board animations, scheduled sounds and vibrations a page starts from now on. */
async function record(page: Page): Promise<void> {
	await page.evaluate(function () {
		const log: Feel = { animations: {}, sounds: [], vibrations: [] };
		Object.assign(window, { feel: log });
		const animate = Element.prototype.animate;
		Element.prototype.animate = function (frames, options) {
			for (const name of ["pub__bell", "pub__flip", "coaster--flying", "pub__shutter"]) {
				if (this.classList.contains(name)) { log.animations[name] = (log.animations[name] ?? 0) + 1; }
			}
			return animate.call(this, frames, options);
		};
		window.addEventListener("viela:sound", event => log.sounds.push((event as CustomEvent<{ sound: string }>).detail.sound));
		Object.defineProperty(Navigator.prototype, "vibrate", { configurable: true, value: (pattern: unknown) => log.vibrations.push(pattern) > 0 });
	});
}
function feel(page: Page): Promise<Feel> { return page.evaluate(() => (window as unknown as { feel: Feel }).feel); }
async function animations(page: Page, name: string): Promise<number> { return (await feel(page)).animations[name] ?? 0; }
async function sounds(page: Page, name: string): Promise<number> { return (await feel(page)).sounds.filter(sound => sound === name).length; }

interface Blackout { readonly over: boolean; readonly lasted: number; readonly turns: readonly string[] }
/** Has the page time its next blackout and note every player it showed in turn meanwhile. */
async function watchBlackout(page: Page): Promise<void> {
	await page.evaluate(function () {
		const seen = { over: false, lasted: 0, turns: [] as string[] };
		(window as unknown as { blackout: typeof seen }).blackout = seen;
		let began = 0;
		const observer = new MutationObserver(function () {
			if (document.querySelector(".table--blackout")) {
				began ||= performance.now();
				const turn = document.querySelector(".player-panel--active strong")!.textContent;
				if (!seen.turns.includes(turn)) { seen.turns.push(turn); }
			}
			else if (began) {
				seen.lasted = performance.now() - began;
				seen.over = true;
				observer.disconnect();
			}
		});
		observer.observe(document.querySelector("main")!, { attributes: true, attributeFilter: ["class"], subtree: true });
	});
}
async function blackoutOf(page: Page): Promise<Blackout> {
	return page.evaluate(() => (window as unknown as { blackout: Blackout }).blackout);
}

test("with motion the table throws the dice, builds suspense, pours beer, rings bells, closes shutters, flips pints, blacks out and vibrates", async function ({ browser, request }) {
	test.setTimeout(150000);
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino", undefined, MOTION);
	const guest = await join(browser, roomId, "Benjamin", undefined, MOTION);
	const contexts = [host.context, guest.context];
	try {
		await startGame([host.page, guest.page]);
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;
		const sleeper = second === host.page ? "Aino" : "Benjamin";
		// A spectator who prefers reduced motion sees every result without the effects.
		const watcher = await join(browser, roomId, "Ceci");
		contexts.push(watcher.context);
		const calm = watcher.page;
		for (const page of [first, second, calm]) { await record(page); }

		await rollWith(request, first, roomId, [1, 1, 6, 6], "first");
		for (const page of [first, second]) {
			await expect(page.locator(".tray .tray__die")).toHaveCount(4);
			expect(await page.locator(".tray__die").evaluateAll(dice => dice.map(die => Number((die as HTMLElement).dataset.value)))).toEqual([1, 1, 6, 6]);
			// The dice are drawn in 3D on the tray's canvas; dice.test.ts checks that they rest on the rolled faces.
			await expect(page.locator(".tray .tray__canvas")).toHaveCount(1);
		}
		await expect(first.locator(".tray__die--suspense")).toHaveCount(0);
		await expect(first.locator(".options--throwing")).toHaveCount(1);
		await expect(first.locator(".options--armed")).toHaveCount(0);
		await expect(calm.locator(".turn-controls__live .option").first()).toBeVisible();
		await expect(calm.locator(".tray")).toHaveCount(0);
		await expect(first.locator(".options--armed")).toBeVisible();
		await expect(first.locator(".tray")).toHaveCount(0);
		await choose(first, "2 ja 12");
		await expect(first.locator(".pub--2 .pub__beer")).toHaveAttribute("style", /--beer: 1\b/);
		await expect(second.locator(".pub--12.pub--lit")).toBeVisible();
		await expect(second.locator("main.table")).toHaveAttribute("style", /--tipsy: 0\b/);
		await rollWith(request, first, roomId, [1, 2, 1, 2], "Vielä yhdet!");
		await expect(second.locator("main.table")).toHaveAttribute("style", /--tipsy: 0\b/);
		await expect(second.locator(".table--tipsy")).toHaveCount(0);
		await choose(first, "3 ja 3");
		// Pints in 2, 3 and 12 make most rolls a pass-out, so the last die keeps everyone waiting.
		await rollWith(request, first, roomId, [1, 1, 1, 2], "Vielä yhdet!");
		for (const page of [first, second]) { await expect(page.locator(".tray__die--suspense")).toHaveCount(1); }
		await expect(second.locator("main.table")).toHaveAttribute("style", /--tipsy: 0\.25/);
		await expect(second.locator(".board")).toHaveCSS("animation-play-state", "paused");
		await choose(first, "2 ja 3");
		await expect(second.locator(".board")).toHaveCSS("animation-play-state", "running");
		await expect(first.locator(".pub--2 .pub__beer")).toHaveAttribute("style", /--beer: 2\b/);
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		for (const page of [first, second]) {
			await expect(page.locator(".pub--lit")).toHaveCount(0);
			await expect(page.locator(".table--tipsy")).toHaveCount(0);
			await expect(page.locator(".pub--2 .pub__beer")).toHaveAttribute("style", /--beer: 0\b/);
			await expect.poll(() => animations(page, "pub__flip")).toBe(3);
		}
		expect(await animations(calm, "pub__flip")).toBe(0);

		await expect(second.locator(".table--my-turn")).toBeVisible();
		await playTurn(request, second, roomId, [[[1, 1, 6, 6], "2 ja 12"]]);
		await second.getByRole("button", { name: "Taksi!", exact: true }).click();

		// Reaching the top of Ohranjyvä rings its bell, and the taxi claims it from under Benjamin's coaster.
		await expect(first.locator(".table--my-turn")).toBeVisible();
		await playTurn(request, first, roomId, [[[1, 1, 4, 4], "2 ja 8"]]);
		for (const page of [first, second]) { await expect.poll(() => animations(page, "pub__bell")).toBe(1); }
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		for (const page of [first, second]) {
			await expect.poll(() => animations(page, "coaster--flying")).toBe(1);
			await expect.poll(() => animations(page, "pub__shutter")).toBe(1);
		}
		for (const page of [first, second, calm]) {
			await expect(page.locator(".pub--2 .pub__shutter")).toBeVisible();
			await expect(page.locator(".pub--2 .pub__pin")).toBeVisible();
		}
		expect(await animations(calm, "pub__bell")).toBe(0);
		expect(await animations(calm, "coaster--flying")).toBe(0);

		// A double clinks twice with motion and once without; four rolls in, Benjamin passes out.
		await expect(second.locator(".table--my-turn")).toBeVisible();
		await playTurn(request, second, roomId, [[[1, 2, 1, 2], "3 ja 3"], [[5, 6, 5, 6], "11 ja 11"]]);
		// One clink per hop with motion, one per move without: the moves so far hopped 1, 2, 1, 1, 1, 2 and 2 rounds.
		for (const page of [first, second]) { await expect.poll(() => sounds(page, "clink")).toBe(10); }
		await expect.poll(() => sounds(calm, "clink")).toBe(7);
		await rollWith(request, second, roomId, [1, 1, 6, 6], "Vielä yhdet!");
		await choose(second, "12");
		for (const page of [first, second]) { await watchBlackout(page); }
		// Without motion the result shows at once, for 1.2 seconds, and there is no blackout. The watching starts before the click, which can take longer than that on a busy computer.
		await Promise.all([
			expect(calm.locator(".outcome--passed-out")).toBeVisible({ timeout: 15000 }),
			...[first, second].map(page => expect(page.locator(".tray__die--suspense")).toHaveCount(1, { timeout: 15000 })),
			rollWith(request, second, roomId, [4, 4, 4, 4], "Vielä yhdet!")
		]);
		await expect(calm.locator(".table--blackout")).toHaveCount(0);
		// The turn stays with the one who passed out until the blackout ends, within three seconds. Only then can the next dice be thrown.
		// The page itself takes the time and notes whose turn it showed, since a busy computer may look at it too late from here.
		for (const page of [first, second]) {
			await expect.poll(() => blackoutOf(page), { timeout: 15000 }).toMatchObject({ over: true });
			const { lasted, turns } = await blackoutOf(page);
			expect(lasted).toBeGreaterThan(2000);
			expect(lasted).toBeLessThan(3000);
			expect(turns).toEqual([sleeper]);
		}
		await expect(first.locator(".table--my-turn")).toBeVisible();
		await rollWith(request, first, roomId, [3, 4, 1, 5], "first");
		await Promise.all([first, second].map(page => expect(page.locator(".tray")).toHaveCount(1)));
		await expect(first.locator(".options--armed")).toBeVisible();
		const vibrations = (await feel(second)).vibrations;
		expect(vibrations).toContainEqual(35);
		expect(vibrations).toContainEqual([90, 60, 90, 60, 260]);
		// Only the active player's device vibrates: once for each of the first player's rolls, never for others.
		expect((await feel(first)).vibrations).toEqual([35, 35, 35, 35, 35]);
		await expect(first.locator(".table--tipsy")).toHaveCount(0);
		await expect(first.locator(".pub--lit")).toHaveCount(0);
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("the night recap shows after the host ends the match and survives a reload", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const guest = await join(browser, roomId, "Benjamin");
	try {
		await startGame([host.page, guest.page]);
		await expect(host.page.locator(".recap")).toHaveCount(0);
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;
		await playTurn(request, first, roomId, [[[3, 4, 1, 5], "7 ja 6"], [[3, 4, 3, 3], "7 ja 6"]]);
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(second.locator(".table--my-turn")).toBeVisible();
		// Three pints in 4, 7 and 9, then double ones: no legal move.
		await playTurn(request, second, roomId, [[[2, 2, 3, 4], "4 ja 7"], [[4, 5, 4, 5], "9 ja 9"]]);
		await rollWith(request, second, roomId, [1, 1, 1, 1], "Vielä yhdet!");
		await expect(first.locator(".table--my-turn")).toBeVisible();
		const watcher = await join(browser, roomId, "Ceci", { width: 375, height: 812 });
		await host.page.getByRole("button", { name: "Lopeta peli" }).click();
		await host.page.getByRole("button", { name: "Kyllä" }).click();
		const firstName = first === host.page ? "Aino" : "Benjamin";
		const secondName = first === host.page ? "Benjamin" : "Aino";
		for (const page of [host.page, guest.page, watcher.page]) {
			const recap = page.locator(".recap");
			await expect(recap.getByRole("heading", { name: "Illan tilastot" })).toBeVisible();
			await expect(recap.locator(".recap__row")).toHaveCount(2);
			const winner = recap.locator(".recap__row", { hasText: firstName });
			const loser = recap.locator(".recap__row", { hasText: secondName });
			await expect(winner).toContainText("Kierroksia taksilla4");
			await expect(winner).toContainText("Eniten heittoja2");
			await expect(loser).toContainText("Sammumiset1");
			await expect(loser).toContainText("Eniten heittoja3");
			await expect(page.locator(".outcome--king")).toHaveCount(0);
			const awards = page.locator(".night-awards");
			await expect(awards.locator(".night-awards__card", { hasText: "Lattiatarkastaja" })).toContainText(secondName);
			await expect(awards.locator(".night-awards__card", { hasText: "Vielä yhdet -mestari" })).toContainText(secondName);
			await expect(awards.locator(".night-awards__card", { hasText: "Taksikonkari" })).toContainText(firstName);
		}
		// The recap sits under the final board across the table's width, not in the side panel.
		async function boxes(page: Page): Promise<Record<"recap" | "board" | "players" | "table", DOMRect>> {
			return page.evaluate(function () {
				const box = (selector: string): DOMRect => document.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect;
				return { recap: box(".recap"), board: box(".board"), players: box(".players"), table: box(".table") };
			});
		}
		const desktop = await boxes(host.page);
		expect(desktop.recap.top).toBeGreaterThanOrEqual(desktop.board.bottom);
		expect(desktop.recap.width).toBeGreaterThan(desktop.players.width * 2);
		await expect(host.page.locator(".players .recap")).toHaveCount(0);
		const phone = await boxes(watcher.page);
		expect(phone.recap.top).toBeGreaterThanOrEqual(phone.board.bottom);
		expect(phone.recap.top).toBeLessThan(phone.players.top);
		expect(phone.recap.width).toBeGreaterThan(phone.table.width * 0.9);
		// The chalkboard log keeps its chalk lettering readable (WCAG AA).
		const contrast = await host.page.locator(".log li").first().evaluate(function (entry) {
			function luminance(colour: string): number {
				const [red, green, blue] = colour.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number).map(function (channel) {
					const value = channel / 255;
					return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
				});
				return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
			}
			const text = luminance(getComputedStyle(entry).color);
			const board = luminance(getComputedStyle(entry.closest(".log")!).backgroundColor);
			return (Math.max(text, board) + 0.05) / (Math.min(text, board) + 0.05);
		});
		expect(contrast).toBeGreaterThanOrEqual(4.5);
		const before = await guest.page.locator(".recap").textContent() ?? "";
		const awardsBefore = await guest.page.locator(".night-awards").textContent() ?? "";
		await guest.page.reload();
		await expect(guest.page.locator(".recap")).toHaveText(before);
		await expect(guest.page.locator(".night-awards")).toHaveText(awardsBefore);
		await watcher.context.close();
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("sound starts only after a gesture, the settings are kept, and a hidden tab marks the player's turn", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const guest = await join(browser, roomId, "Benjamin");
	try {
		await startGame([host.page, guest.page]);
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;
		function audioFiles(page: Page): Promise<string[]> {
			return page.evaluate(() => performance.getEntriesByType("resource").map(entry => entry.name).filter(name => name.includes("/audio/")));
		}
		// The waiting player's tab goes to the background; its title and icon mark the turn when it arrives.
		await second.evaluate(function () {
			Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
			document.dispatchEvent(new Event("visibilitychange"));
		});
		const title = await second.title();
		await rollWith(request, first, roomId, [3, 4, 1, 5], "first");
		await choose(first, "7 ja 6");
		// The dice and clinks are synthesized; the taxi is a recorded take, so it loads once sound may start.
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect.poll(() => audioFiles(first)).toContainEqual(expect.stringMatching(/\/audio\/taxi-\d\.mp3$/));
		await expect(second.locator(".table--my-turn")).toBeVisible();
		await expect(second).toHaveTitle(/Sinun vuorosi!/);
		await expect(second.locator("link[rel='icon']")).toHaveAttribute("href", "/games/viela/art/favicon-turn.svg");
		await second.evaluate(function () {
			Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
			document.dispatchEvent(new Event("visibilitychange"));
		});
		await expect(second).toHaveTitle(title);

		// A page nobody has clicked yet loads no sound at all.
		const watcher = await browser.newContext({ viewport: { width: 1280, height: 800 } });
		const quiet = await watcher.newPage();
		await quiet.goto(`/r/${roomId}`);
		await expect(quiet.getByRole("heading", { name: /./ }).first()).toBeVisible();
		await quiet.waitForTimeout(500);
		expect(await audioFiles(quiet)).toEqual([]);
		await watcher.close();

		const toggle = first.getByRole("button", { name: "Äänet", exact: true });
		await expect(toggle).toHaveAttribute("aria-pressed", "true");
		await toggle.click();
		await expect(toggle).toHaveAttribute("aria-pressed", "false");
		await first.reload();
		await expect(first.getByRole("button", { name: "Äänet", exact: true })).toHaveAttribute("aria-pressed", "false");
		await first.getByRole("button", { name: "Miten pelataan?" }).click();
		await expect(first.getByRole("slider", { name: "Äänenvoimakkuus" })).toBeDisabled();
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("pointing at an option draws guide lines to its pubs, and the lettering comes from the game's own server", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const guest = await join(browser, roomId, "Benjamin");
	try {
		await startGame([host.page, guest.page]);
		const first = await activeOf([host.page, guest.page]);
		await rollWith(request, first, roomId, [3, 4, 1, 5], "first");
		await expect(first.locator(".options--armed")).toBeVisible();
		await first.mouse.move(0, 0);
		await first.getByRole("button", { name: /^7 ja 6:/ }).hover();
		await expect(first.locator(".guides__line")).toHaveCount(2);
		const ends = await first.locator(".guides__line").evaluateAll(function (lines) {
			return lines.map(function (line) {
				const path = line as SVGPathElement;
				const end = path.getPointAtLength(path.getTotalLength());
				const box = path.ownerSVGElement!.getBoundingClientRect();
				const target = document.querySelector(`.pub--${path.dataset.pub} .pint--preview`)!.getBoundingClientRect();
				return { pub: path.dataset.pub, inside: Math.abs(box.left + end.x - (target.left + target.width / 2)) < 2 && Math.abs(box.top + end.y - target.bottom) < 2 };
			});
		});
		expect(ends).toEqual([{ pub: "7", inside: true }, { pub: "6", inside: true }]);
		await first.mouse.move(0, 0);
		await expect(first.locator(".guides__line")).toHaveCount(0);
		// A mat lifts when pointed at. A pointer at its lower edge keeps it lifted, so it neither flickers nor misses a click.
		const mat = first.getByRole("button", { name: /^7 ja 6:/ });
		const place = (await mat.boundingBox())!;
		await first.mouse.move(place.x + place.width / 2, place.y + place.height - 1);
		const pointed = await mat.evaluate(async function (element) {
			const frames: boolean[] = [];
			for (let frame = 0; frame < 20; frame++) {
				await new Promise(function (done) { requestAnimationFrame(done); });
				frames.push(element.matches(":hover"));
			}
			return frames;
		});
		expect(pointed.slice(2)).not.toContain(false);
		await first.mouse.move(0, 0);

		const fonts = await first.evaluate(async function () {
			const slab = await document.fonts.load("16px 'Alfa Slab One'", "Pöytä äöå");
			const chalk = await document.fonts.load("700 16px Caveat", "Pöytä äöå");
			return {
				slab: slab.length > 0 && slab.every(face => face.status === "loaded"),
				chalk: chalk.length > 0 && chalk.every(face => face.status === "loaded"),
				files: performance.getEntriesByType("resource").map(entry => entry.name).filter(name => name.endsWith(".woff2")),
			};
		});
		expect(fonts.slab && fonts.chalk).toBe(true);
		expect(fonts.files.length).toBeGreaterThan(0);
		for (const file of fonts.files) { expect(new URL(file).origin).toBe(new URL(first.url()).origin); }
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("on a big screen the whole table grows, fills the window and still points at the right pubs", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino", { width: 2800, height: 1400 });
	const guest = await join(browser, roomId, "Benjamin", { width: 2800, height: 1400 });
	try {
		await startGame([host.page, guest.page]);
		const first = await activeOf([host.page, guest.page]);
		await expect(first.locator(".table")).toHaveCSS("zoom", "1.4");
		await rollWith(request, first, roomId, [3, 4, 1, 5], "first");
		await expect(first.locator(".options--armed")).toBeVisible();
		await expect.poll(() => first.evaluate(() => document.querySelector(".app__footer")!.getBoundingClientRect().top - document.querySelector(".turn-controls")!.getBoundingClientRect().bottom)).toBeLessThanOrEqual(32);
		expect(await first.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0]);
		await first.getByRole("button", { name: /^7 ja 6:/ }).hover();
		await expect(first.locator(".guides__line")).toHaveCount(2);
		const misses = await first.locator(".guides__line").evaluateAll(function (lines) {
			return lines.map(function (line) {
				const path = line as SVGPathElement;
				const end = path.getPointAtLength(path.getTotalLength()).matrixTransform(path.getScreenCTM()!);
				const target = document.querySelector(`.pub--${path.dataset.pub} .pint--preview`)!.getBoundingClientRect();
				return Math.hypot(end.x - (target.left + target.width / 2), end.y - target.bottom);
			});
		});
		expect(Math.max(...misses)).toBeLessThan(3);
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("on phones the lobby keeps \"Olen valmis\" on screen, pop-ups cover the turn panel, and a sideways phone fits the board beside the turn panel", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const touch = { hasTouch: true, isMobile: true };
	const upright = await join(browser, roomId, "Pysty", { width: 360, height: 640 }, touch);
	const sideways = await join(browser, roomId, "Vaaka", { width: 844, height: 390 }, touch);
	try {
		for (const page of [upright.page, sideways.page]) {
			const ready = page.getByRole("button", { name: "Olen valmis" });
			await page.evaluate(() => scrollTo(0, 0));
			const box = (await ready.boundingBox())!;
			expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
			const size = await page.evaluate(() => [...document.querySelectorAll(".topbar .button--compact")].map(button => button.getBoundingClientRect().height));
			for (const height of size) { expect(height).toBeGreaterThanOrEqual(44); }
		}
		await startGame([upright.page, sideways.page]);

		const view = sideways.page.viewportSize()!;
		const fits = await sideways.page.evaluate(function () {
			const board = document.querySelector(".board")!.getBoundingClientRect();
			const controls = document.querySelector(".turn-controls")!.getBoundingClientRect();
			return { boardTop: board.top, boardBottom: board.bottom, boardRight: board.right, controlsTop: controls.top, controlsLeft: controls.left, wide: document.documentElement.scrollWidth };
		});
		expect(fits.boardTop).toBeGreaterThanOrEqual(0);
		expect(fits.boardBottom).toBeLessThanOrEqual(view.height);
		expect(fits.controlsTop).toBeLessThan(view.height / 2);
		expect(fits.controlsLeft).toBeGreaterThanOrEqual(fits.boardRight);
		expect(fits.wide).toBeLessThanOrEqual(view.width);

		const active = await activeOf([upright.page, sideways.page]);
		await rollWith(request, active, roomId, [4, 5, 1, 1], "first");
		await expect(sideways.page.locator(".turn-controls__live .option__pub").first()).toBeVisible();
		// The pubs' names stay inside their boxes; "Vastavirta" and "Ohranjyvä" are the longest words.
		const room = await sideways.page.evaluate(() => [...document.querySelectorAll(".turn-controls__live .option__pub")].map(function (name) {
			const text = document.createRange();
			text.selectNodeContents(name);
			return name.closest(".option")!.getBoundingClientRect().right - text.getBoundingClientRect().right;
		}));
		expect(Math.min(...room)).toBeGreaterThanOrEqual(4);
		await choose(active, "9 ja 2");
		await active.getByRole("button", { name: "Taksi!", exact: true }).tap();
		for (const page of [upright.page, sideways.page]) {
			const popUp = page.locator(".outcome--taxi");
			await expect(popUp).toBeVisible();
			const [pop, panel, board] = await Promise.all([popUp.boundingBox(), page.locator(".turn-controls").boundingBox(), page.locator(".board").boundingBox()]);
			expect(pop!.y).toBeGreaterThanOrEqual(panel!.y);
			expect(pop!.y + pop!.height).toBeLessThanOrEqual(panel!.y + panel!.height + 1);
			expect(pop!.y >= board!.y + board!.height || pop!.x >= board!.x + board!.width).toBe(true);
		}
	}
	finally { await upright.context.close(); await sideways.context.close(); }
});

test("a turn's first dice are thrown by themselves, after the previous player has finished passing out", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino", undefined, MOTION, { firstRoll: true });
	const guest = await join(browser, roomId, "Benjamin", undefined, MOTION, { firstRoll: true });
	try {
		await forceDice(request, roomId, [1, 1, 1, 6, 6]);
		await startGame([host.page, guest.page]);
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;
		await expect(first.locator(".turn-controls__status")).toContainText("Kalja tulossa");
		await choose(first, "2 ja 12");
		await rollWith(request, first, roomId, [1, 2, 1, 2], "Vielä yhdet!");
		await choose(first, "3 ja 3");
		// Nothing but 2, 3 and 12 fits any more. The dice after the pass-out are the next player's.
		await rollWith(request, first, roomId, [4, 4, 4, 4], "Vielä yhdet!");
		await expect(second.locator(".table--blackout")).toBeVisible();
		await expect(second.locator(".table--my-turn")).toHaveCount(0);
		const calm = await second.evaluate(() => new Promise<{ thrown: boolean }>(function (done) {
			const observer = new MutationObserver(function () {
				if (document.querySelector(".table--blackout")) { return; }
				observer.disconnect();
				done({ thrown: document.querySelector(".tray") !== null });
			});
			observer.observe(document.querySelector("main")!, { attributes: true });
		}));
		expect(calm.thrown).toBe(false);
		await expect(second.locator(".table--my-turn")).toBeVisible();
		await expect(second.locator(".options--armed")).toBeVisible();
		await expect(second.locator(".turn-controls__live .option")).toHaveCount(3);
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("a pass-out plays to its end although the next player, who sees no motion, has already rolled", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino", undefined, MOTION);
	const guest = await join(browser, roomId, "Benjamin");
	try {
		await startGame([host.page, guest.page]);
		if (await activeOf([host.page, guest.page]) === guest.page) {
			await playTurn(request, guest.page, roomId, [[[3, 4, 1, 5], "7 ja 6"]]);
			await guest.page.getByRole("button", { name: "Taksi!", exact: true }).click();
		}
		await expect(host.page.locator(".table--my-turn")).toBeVisible();
		await playTurn(request, host.page, roomId, [[[1, 1, 6, 6], "2 ja 12"], [[1, 2, 1, 2], "3 ja 3"]]);
		await rollWith(request, host.page, roomId, [4, 4, 4, 4], "Vielä yhdet!");
		await rollWith(request, guest.page, roomId, [3, 4, 1, 5], "first");
		await expect(host.page.locator(".table--blackout")).toBeVisible();
		await expect(host.page.locator(".turn-controls__live .option")).toHaveCount(0);
		await expect(host.page.locator(".table--blackout")).toHaveCount(0, { timeout: 4000 });
		await expect(host.page.locator(".tray")).toHaveCount(1);
		await expect(host.page.locator(".turn-controls")).toContainText("Valitsee");
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("the tutorial explains a newcomer's first night step by step, and the lobby's checkbox leaves it out", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const learner = await join(browser, roomId, "Aino", undefined, {}, { tutorial: true });
	const friend = await join(browser, roomId, "Benjamin", undefined, {}, { tutorial: true });
	try {
		const tutorial = friend.page.getByRole("checkbox", { name: "Opasta minua pelin aikana" });
		await expect(friend.page.locator(".quick-rules__lines li")).toHaveCount(5);
		await expect(tutorial).toBeChecked();
		await tutorial.uncheck();
		await startGame([learner.page, friend.page]);
		const lesson = learner.page.locator(".lesson");
		await expect(friend.page.locator(".lesson")).toHaveCount(0);
		await expect(lesson).toContainText("Tavoite: kolme kantapaikkaa");
		await lesson.getByRole("button", { name: "Selvä" }).click();
		if (await activeOf([learner.page, friend.page]) === friend.page) {
			await playTurn(request, friend.page, roomId, [[[3, 4, 1, 5], "7 ja 6"]]);
			await friend.page.getByRole("button", { name: "Taksi!", exact: true }).click();
		}
		await rollWith(request, learner.page, roomId, [1, 1, 6, 6], "first");
		await expect(lesson).toContainText("Valitse noppien jako");
		await choose(learner.page, "2 ja 12");
		await expect(lesson).toContainText("Heitä uudestaan tai ota taksi");
		await rollWith(request, learner.page, roomId, [1, 2, 1, 2], "Vielä yhdet!");
		await choose(learner.page, "3 ja 3");
		await expect(lesson).toContainText("Mieti, uskallatko vielä");
		await rollWith(request, learner.page, roomId, [4, 4, 4, 4], "Vielä yhdet!");
		await expect(lesson).toContainText("Ota taksi aiemmin");
		await lesson.getByRole("button", { name: "Lopeta opastus" }).click();
		await expect(lesson).toHaveCount(0);
	}
	finally { await learner.context.close(); await friend.context.close(); }
});

test("everyone sees whose turn it is and who is watching", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const longName = "Wilhelmiina Wäinämöinen";
	const phone = await join(browser, roomId, longName, { width: 375, height: 812 });
	const laptop = await join(browser, roomId, "Kone", { width: 1280, height: 800 });
	const contexts = [phone.context, laptop.context];
	try {
		await startGame([phone.page, laptop.page]);
		await expect(laptop.page.locator(".spectators, .board__spectators")).toHaveCount(0);
		const watcher = await join(browser, roomId, "Ceci", { width: 390, height: 844 });
		contexts.push(watcher.context);
		const pages = [phone.page, laptop.page, watcher.page];
		for (const page of pages) { await expect(page.locator(".spectators li")).toHaveText([page === watcher.page ? "Ceci (sinä)" : "Ceci"]); }
		// The phones' list is below the screen, so the board's corner shows the spectator as well.
		await expect(phone.page.locator(".board__spectators")).toBeInViewport({ ratio: 1 });
		await expect(laptop.page.locator(".board__spectators")).toBeHidden();

		// The lap changes only after both have had their turn.
		for (const lap of ["Kierros 1", "Kierros 1", "Kierros 2"]) {
			for (const page of pages) { await expect(page.locator(".turn-controls__lap")).toHaveText(lap); }
			const active = await activeOf([phone.page, laptop.page]);
			await playTurn(request, active, roomId, [[[1, 2, 4, 6], "7 ja 6"]]);
			await active.getByRole("button", { name: "Taksi!", exact: true }).click();
			await expect(active.locator(".table--my-turn")).toHaveCount(0);
		}

		for (const [active, name] of [[phone.page, longName], [laptop.page, "Kone"]] as const) {
			const other = active === phone.page ? laptop.page : phone.page;
			await turnTo(active, other, request, roomId);
			for (const page of pages) {
				const band = page.locator(".turn-controls__live .turn-controls__status");
				await expect(band.locator("strong")).toHaveText(page === active ? "Sinun vuorosi" : `Vuorossa: ${name}`);
				await expect(page.locator(".player-panel", { has: page.locator(".player-panel__turn") })).toContainText(name);
				await expect(page.locator(".player-panel__turn")).toHaveCount(1);
				// Even a long name keeps the band's height, so the board never moves with the turn.
				expect((await band.boundingBox())!.height).toBeLessThan(62);
			}
			for (const page of [phone.page, watcher.page]) { await expect(page.locator(".turn-controls__live .turn-controls__coaster")).toBeVisible(); }
		}

		await watcher.context.close();
		for (const page of [phone.page, laptop.page]) { await expect(page.locator(".spectators, .board__spectators")).toHaveCount(0); }
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("a box with two picks says tai between them without taking the pointer, and stays still for those who wait", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const first = await join(browser, roomId, "Reiska");
	const second = await join(browser, roomId, "Vieras");
	try {
		await startGame([first.page, second.page]);
		const active = await activeOf([first.page, second.page]);
		const waiting = active === first.page ? second.page : first.page;
		await rollWith(request, active, roomId, [1, 1, 6, 6], "first");
		await choose(active, "2 ja 12");
		await rollWith(request, active, roomId, [1, 3, 4, 5], "Vielä yhdet!");
		await expect(active.locator(".options--armed")).toBeVisible();
		const box = active.locator(".turn-controls__live .option--split").first();
		const or = box.locator(".option__or");
		await expect(or).toHaveText("tai");
		const [upper, word, lower] = await Promise.all([box.locator(".option__pick").first().boundingBox(), or.boundingBox(), box.locator(".option__pick").last().boundingBox()]);
		expect(word!.y).toBeGreaterThanOrEqual(upper!.y + upper!.height);
		expect(word!.y + word!.height).toBeLessThanOrEqual(lower!.y);
		// Crossing the word always points at one of the picks, so the preview never goes out in between.
		for (let y = upper!.y + upper!.height - 2; y <= lower!.y + 2; y += 2) {
			await active.mouse.move(word!.x + word!.width / 2, y);
			expect(await active.evaluate(() => document.querySelectorAll(".option__pick:hover").length)).toBe(1);
		}

		const still = waiting.locator(".turn-controls__live .option--split").first();
		await still.hover();
		expect(await still.evaluate(element => getComputedStyle(element).transform)).toBe("none");
	}
	finally { await first.context.close(); await second.context.close(); }
});
