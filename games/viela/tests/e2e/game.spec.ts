import { test, expect, type Page } from "@playwright/test";
import { activeOf, choose, createRoom, forceDice, join, MOTION, playTurn, rollWith, startGame } from "./helpers";

test("two players pass out, take a taxi to a regular pub and crown a Kapakkakuningas, with a spectator and a refresh", async function ({ browser, request }) {
	// Full motion throws the dice before every choice, so this long match needs more time.
	test.setTimeout(150000);
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino", undefined, MOTION);
	const guest = await join(browser, roomId, "Benjamin", undefined, MOTION);
	const contexts = [host.context, guest.context];
	try {
		await startGame([host.page, guest.page]);
		const first = await activeOf([host.page, guest.page]);
		const second = first === host.page ? guest.page : host.page;

		// Options show their dice pairs instead of a separate dice row.
		await rollWith(request, first, roomId, [3, 4, 1, 5], "first");
		const option = first.getByRole("button", { name: /^7 ja 6:/ });
		await expect(option.locator(".option__pair")).toHaveCount(2);
		await expect(option).toContainText("Plevna");
		await expect(option).toContainText("Telakka");
		await expect(first.locator(".turn-controls .dice")).toHaveCount(0);
		// Pointing at an option previews its pints; the waiting player sees the same options without controls.
		// The options may appear under the pointer; the preview follows it once it moves.
		await first.mouse.move(0, 0);
		await option.hover();
		await expect(first.locator(".pub--7.pub--preview")).toBeVisible();
		await expect(first.locator(".pub--6.pub--preview")).toBeVisible();
		await expect(second.locator(".turn-controls__live .option")).toHaveCount(await first.locator(".turn-controls__live .option").count());
		await expect(second.locator(".turn-controls__live [data-option]:not(:disabled)")).toHaveCount(0);
		await expect(first.locator(".options--armed")).toBeVisible();
		await option.click();
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(second.locator(".table--my-turn")).toBeVisible();
		// The log tells where the player drank, by pub name only.
		await expect(second.locator(".log li").first()).toHaveText(/^.+ kuppiloissa Plevna ja Telakka$/);
		await playTurn(request, second, roomId, [[[1, 2, 3, 4], "3 ja 7"]]);
		await second.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(first.locator(".table--my-turn")).toBeVisible();

		// Three pints in 4, 7 and 9, then double ones: no legal move.
		await playTurn(request, first, roomId, [[[2, 2, 3, 4], "4 ja 7"], [[4, 5, 4, 5], "9 ja 9"]]);
		await rollWith(request, first, roomId, [1, 1, 1, 1], "Vielä yhdet!");
		// Instead of hopping up, the three pints tip over and run back down before the pop-up appears.
		await expect(first.locator(".pint--spilled")).toHaveCount(3);
		await expect(second.locator(".pint--spilled")).toHaveCount(3);
		await expect(first.locator(".outcome--passed-out")).toContainText("Sammuit!");
		await expect(second.locator(".outcome--passed-out")).toContainText("sammui!");
		const flavour = await first.locator(".outcome--passed-out > span:not([class])").innerText();
		expect(flavour.length).toBeGreaterThan(0);
		await expect(second.locator(".outcome--passed-out > span:not([class])")).toHaveText(flavour);
		await expect(first.locator(".pint")).toHaveCount(0);

		// Second player tops Ohranjyvä (pub 2, three rounds) and takes a taxi.
		await expect(second.locator(".table--my-turn")).toBeVisible();
		await playTurn(request, second, roomId, [[[1, 1, 1, 1], "2 ja 2"], [[1, 1, 1, 1], "2"]]);
		await second.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(first.locator(".outcome--regular")).toContainText("Ohranjyvä on nyt kantapaikka!");
		await expect(first.locator(".pub--2.pub--regular")).toBeVisible();
		// The regular pub's shutter is down in the owner's colour, with their coaster pinned to the sign.
		for (const page of [first, second]) {
			await expect(page.locator(".pub--2 .pub__shutter")).toBeVisible();
			await expect(page.locator(".pub--2 .pub__sign .pub__pin")).toBeVisible();
		}

		// A spectator joins mid-match and sees the same board without controls.
		const watcher = await join(browser, roomId, "Ceci", undefined, MOTION);
		contexts.push(watcher.context);
		await expect(watcher.page.locator(".board .pub")).toHaveCount(11);
		await expect(watcher.page.locator(".pub--2.pub--regular")).toBeVisible();
		await expect(watcher.page.locator(".pub--2 .pub__shutter")).toBeVisible();
		await expect(watcher.page.locator(".pub--2 .pub__sign .pub__pin")).toBeVisible();
		await expect(watcher.page.locator(".pub--2 .pub__rounds .coaster")).toHaveCount(0);
		await expect(watcher.page.locator(".turn-controls__actions button")).toHaveCount(0);

		// A refresh keeps the seat.
		await first.reload();
		await expect(first.locator(".table--my-turn")).toBeVisible();
		await expect(first.getByLabel("Millä nimellä tilaat?")).toHaveCount(0);

		// First player tops pubs 12, 3 and 11 in one turn; completing the third wins at once, without a taxi.
		await playTurn(request, first, roomId, [
			[[6, 6, 6, 6], "12 ja 12"], [[6, 6, 6, 6], "12"],
			[[1, 2, 1, 2], "3 ja 3"], [[1, 2, 1, 2], "3 ja 3"], [[1, 2, 1, 2], "3"],
			[[5, 6, 5, 6], "11 ja 11"], [[5, 6, 5, 6], "11 ja 11"]
		]);
		await rollWith(request, first, roomId, [5, 6, 5, 6], "Vielä yhdet!");
		await expect(first.locator(".options--armed")).toBeVisible();
		// 5+6 with 5+6 comes up twice, so the move has two boxes.
		const viewers = [host.page, guest.page, watcher.page];
		// Bottle caps burst over every viewer's table for a moment, so the watch for them starts before the click.
		const caps = viewers.map(page => expect(page.locator(".caps .cap")).toHaveCount(20, { timeout: 15000 }));
		await Promise.all([...caps, first.getByRole("button", { name: /^11:/ }).first().click()]);
		await expect(first.locator(".outcome--king")).toBeVisible();
		await expect(first.getByRole("button", { name: "Taksi!", exact: true })).toHaveCount(0);
		await expect(first.getByRole("button", { name: "Vielä yhdet!" })).toHaveCount(0);
		const winnerName = first === host.page ? "Aino" : "Benjamin";
		// The spotlight finds the winner's panel.
		for (const page of viewers) {
			await expect(page.locator(".turn-controls")).toContainText(`${winnerName} on Kapakkakuningas!`);
			await expect(page.locator(".outcome--king")).toBeVisible();
			await expect(page.locator(".outcome--king .outcome__portrait")).toHaveAttribute("src", /^\/games\/viela\/coasters\/portraits\//);
			const awards = page.locator(".night-awards");
			await expect(awards.getByRole("heading", { name: "Illan saavutukset" })).toBeVisible();
			await expect(awards.locator(".night-awards__card").filter({ hasNotText: /Hidas nautiskelija|Kulauttaja/ })).toHaveCount(7);
			await expect(awards.locator(".night-awards__card", { hasText: "Taksikonkari" })).toContainText(winnerName);
			await expect(page.locator(".player-panel--spotlight")).toContainText(winnerName);
			const recap = page.locator(".recap");
			await expect(recap.getByRole("heading", { name: "Illan tilastot" })).toBeVisible();
			await expect(recap.locator(".recap__row")).toHaveCount(2);
			await expect(recap.locator(".recap__row", { hasText: winnerName })).toContainText("Kantapaikat3");
		}
		const recapBefore = await watcher.page.locator(".recap").textContent() ?? "";
		await watcher.page.reload();
		await expect(watcher.page.locator(".recap")).toHaveText(recapBefore);
		await expect(host.page.getByRole("button", { name: "Uusi ilta" })).toBeVisible();
		await expect(guest.page.getByRole("button", { name: "Uusi ilta" })).toHaveCount(0);
		await host.page.getByRole("button", { name: "Uusi ilta" }).click();
		await expect(guest.page.locator(".pub--regular")).toHaveCount(0);
	}
	finally { for (const context of contexts) { await context.close(); } }
});

test("the new lobby portraits load, are reserved, and follow players into the match", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const phone = await join(browser, roomId, "Pekka", { width: 360, height: 640 }, { hasTouch: true, isMobile: true });
	try {
		const phonePicker = phone.page.getByRole("group", { name: "Valitse hahmosi" });
		const hostPicker = host.page.getByRole("group", { name: "Valitse hahmosi" });
		await expect(phonePicker.getByRole("button", { name: "Hahmo 1", exact: true })).toHaveCount(0);
		const minttu = phonePicker.getByRole("button", { name: "Hahmo 9", exact: true });
		const buttmuncher = hostPicker.getByRole("button", { name: "Hahmo 10", exact: true });
		await expect(phonePicker.locator("[data-gentleman='pamppu']")).toBeVisible();

		for (const [index, name] of ["minttu", "buttmuncher", "kisse", "tuhtikki", "sandels", "hattu", "jansu", "pontti", "zoolie", "matrixx", "karva", "olot", "laura"].entries()) {
			const choice = phonePicker.getByRole("button", { name: `Hahmo ${index + 9}`, exact: true });
			const image = choice.locator(`[data-gentleman='${name}'] img`);
			await expect(image).toHaveAttribute("src", `/games/viela/coasters/heads/${name}.jpg`);
			await expect(image).toHaveJSProperty("naturalWidth", 256);
		}

		await minttu.tap();
		await expect(minttu).toHaveAttribute("aria-pressed", "true");
		await expect(hostPicker.getByRole("button", { name: "Hahmo 9", exact: true })).toHaveCount(0);
		await expect(host.page.locator(".lobby__main > .lobby__players [data-gentleman='minttu']")).toBeVisible();
		await buttmuncher.click();
		await expect(buttmuncher).toHaveAttribute("aria-pressed", "true");
		await expect(phonePicker.getByRole("button", { name: "Hahmo 10", exact: true })).toHaveCount(0);
		await expect(host.page.getByText(/^(Minttu|Buttmuncher|Kisse|Tuhtikki|Sandels|Hattu|Jansu|Pöntti|Zoolie|Matrixx)$/)).toHaveCount(0);

		const hattu = hostPicker.getByRole("button", { name: "Hahmo 14", exact: true });
		await hattu.click();
		await expect(hattu).toHaveAttribute("aria-pressed", "true");
		await expect(phonePicker.getByRole("button", { name: "Hahmo 14", exact: true })).toHaveCount(0);
		await expect(phonePicker.getByRole("button", { name: "Hahmo 10", exact: true })).toBeVisible();

		await phone.page.reload();
		await expect(minttu).toHaveAttribute("aria-pressed", "true");
		await startGame([host.page, phone.page]);
		await expect(host.page.locator(".players [data-gentleman='minttu']")).toBeVisible();
		await expect(phone.page.locator(".players [data-gentleman='hattu']")).toBeVisible();
	}
	finally { await host.context.close(); await phone.context.close(); }
});

test("a player picks a drink in the lobby and the lanes pour it for everyone during their turn", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino");
	const phone = await join(browser, roomId, "Pekka", { width: 360, height: 640 }, { hasTouch: true, isMobile: true });
	try {
		for (const page of [host.page, phone.page]) {
			const picker = page.getByRole("group", { name: "Valitse juomasi" });
			await expect(picker.getByRole("button")).toHaveCount(9);
			await expect(picker.getByRole("button", { name: "Lager", exact: true })).toHaveAttribute("aria-pressed", "true");
		}
		// Both players may pour cider: drinks are not reserved.
		for (const page of [phone.page, host.page]) {
			const cider = page.getByRole("group", { name: "Valitse juomasi" }).getByRole("button", { name: "Siideri", exact: true });
			await cider.click();
			await expect(cider).toHaveAttribute("aria-pressed", "true");
			await expect.poll(() => cider.evaluate(element => getComputedStyle(element, "::before").opacity)).toBe("1");
			await expect(cider.locator(".drink-glass")).toHaveAttribute("data-glass", "stemmed");
		}
		await host.page.getByRole("group", { name: "Valitse juomasi" }).getByRole("button", { name: "Stout", exact: true }).click();
		await expect(host.page.getByRole("button", { name: "Stout", exact: true })).toHaveAttribute("aria-pressed", "true");
		await phone.page.reload();
		await expect(phone.page.getByRole("button", { name: "Siideri", exact: true })).toHaveAttribute("aria-pressed", "true");
		await startGame([host.page, phone.page]);
		const first = await activeOf([host.page, phone.page]);
		const expected = first === host.page ? "stout" : "siideri";
		const colours = { stout: "rgba(30, 15, 8, 0.94)", siideri: "rgba(196, 166, 38, 0.72)" } as const;
		async function poured(drink: keyof typeof colours): Promise<void> {
			for (const page of [host.page, phone.page]) {
				const beer = page.locator(".pub--7 .pub__beer");
				await expect.poll(() => beer.evaluate(element => getComputedStyle(element).backgroundImage)).toContain(colours[drink]);
				const glass = page.locator(".pub--7 .pint:not(.pint--preview) .drink-glass");
				await expect(glass).toHaveAttribute("data-glass", drink === "siideri" ? "stemmed" : "pint");
			}
		}
		await rollWith(request, first, roomId, [3, 4, 1, 5], "first");
		await choose(first, "7 ja 6");
		await poured(expected);
		await first.getByRole("button", { name: "Taksi!", exact: true }).click();
		const second = first === host.page ? phone.page : host.page;
		await expect(second.locator(".table--my-turn")).toBeVisible();
		await rollWith(request, second, roomId, [3, 4, 1, 5], "first");
		await choose(second, "7 ja 6");
		await poured(expected === "stout" ? "siideri" : "stout");
	}
	finally { await host.context.close(); await phone.context.close(); }
});

test("gin pours as clear as vodka, with a lemon wheel at the surface", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const gin = await join(browser, roomId, "Aino");
	const vodka = await join(browser, roomId, "Pekka");
	try {
		await gin.page.getByRole("button", { name: "Gin", exact: true }).click();
		await vodka.page.getByRole("button", { name: "Vodka", exact: true }).click();
		for (const [page, name] of [[gin.page, "Gin"], [vodka.page, "Vodka"]] as const) { await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true"); }
		const ginGlass = gin.page.getByRole("button", { name: "Gin", exact: true }).locator(".drink-glass");
		await expect(ginGlass).toHaveAttribute("data-glass", "highball");
		await expect.poll(() => ginGlass.evaluate(element => getComputedStyle(element, "::after").opacity)).toBe("1");
		await startGame([gin.page, vodka.page]);
		const look: Record<string, { background: string; lemon: string }> = {};
		for (let turn = 0; turn < 2; turn++) {
			const active = await activeOf([gin.page, vodka.page]);
			await rollWith(request, active, roomId, [3, 4, 1, 5], "first");
			await choose(active, "7 ja 6");
			const beer = vodka.page.locator(".pub--7 .pub__beer");
			look[active === gin.page ? "gin" : "vodka"] = await beer.evaluate(element => ({ background: getComputedStyle(element).backgroundImage, lemon: getComputedStyle(element, "::after").opacity }));
			await active.getByRole("button", { name: "Taksi!", exact: true }).click();
			await expect(active.locator(".table--my-turn")).toHaveCount(0);
		}
		expect(look.gin!.background).toBe(look.vodka!.background);
		expect(look.gin!.lemon).toBe("1");
		expect(look.vodka!.lemon).toBe("0");
	}
	finally { await gin.context.close(); await vodka.context.close(); }
});

test("the host skips an absent player's turn", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Isäntä");
	const guest = await join(browser, roomId, "Vieras");
	try {
		await startGame([host.page, guest.page]);
		if (await activeOf([host.page, guest.page]) === host.page) {
			await playTurn(request, host.page, roomId, [[[1, 2, 3, 4], "3 ja 7"]]);
			await host.page.getByRole("button", { name: "Taksi!", exact: true }).click();
		}
		await expect(guest.page.locator(".table--my-turn")).toBeVisible();
		await guest.context.close();
		await expect(host.page.locator(".player-panel", { hasText: "Vieras" })).toContainText("poissa");
		await host.page.getByRole("button", { name: "Ohita vuoro" }).click();
		await host.page.getByRole("button", { name: "Kyllä" }).click();
		await expect(host.page.locator(".table--my-turn")).toBeVisible();
		await expect(host.page.locator(".log")).toContainText("vuoro ohitettiin");
	}
	finally { await host.context.close(); }
});

test("the phone layout has no horizontal scroll and keeps the controls reachable", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const phone = await join(browser, roomId, "Puhelin", { width: 375, height: 812 });
	const desktop = await join(browser, roomId, "Kone");
	try {
		await startGame([phone.page, desktop.page]);
		const active = await activeOf([phone.page, desktop.page]);
		if (active === desktop.page) {
			await playTurn(request, desktop.page, roomId, [[[1, 2, 3, 4], "3 ja 7"]]);
			await desktop.page.getByRole("button", { name: "Taksi!", exact: true }).click();
		}
		await expect(phone.page.locator(".table--my-turn")).toBeVisible();
		const widths = await phone.page.evaluate(function () { return { scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }; });
		expect(widths.scroll).toBeLessThanOrEqual(widths.client);
		await expect(phone.page.locator(".pub")).toHaveCount(11);
		await rollWith(request, phone.page, roomId, [1, 2, 3, 4], "first");
		await expect(phone.page.locator(".turn-controls__live .option").first()).toBeInViewport();
	}
	finally { await phone.context.close(); await desktop.context.close(); }
});

test("the rules help opens from a Vielä yhdet invite and an unknown room says so", async function ({ page, request }) {
	const roomId = await createRoom(request);
	await page.goto(`/r/${roomId}`);
	await page.getByRole("button", { name: "Miten pelataan?" }).click();
	const rules = page.getByRole("dialog");
	await expect(rules).toContainText("Kapakkakierroksen säännöt");
	await page.keyboard.press("Escape");
	await expect(rules).toBeHidden();
	await page.goto("/r/ei-ole-tallaista");
	await expect(page.getByRole("heading", { name: "Pöytää ei löytynyt. Tarkista kutsulinkki." })).toBeVisible();
	await page.getByRole("link", { name: "Takaisin" }).click();
	await expect(page.getByRole("button", { name: "Kokoa porukka" })).toBeVisible();
});

test("the host copies the invite link and ends a match early, and reduced motion follows the system setting", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Isäntä", undefined, MOTION);
	const guest = await join(browser, roomId, "Vieras", { width: 1280, height: 800 }, { reducedMotion: "reduce" });
	try {
		await host.context.grantPermissions(["clipboard-read", "clipboard-write"]);
		// The lobby has the invite link once, and it copies by keyboard as well as by click.
		await expect(guest.page.getByRole("button", { name: "Kopioi kutsulinkki" })).toHaveCount(0);
		await guest.context.grantPermissions(["clipboard-read", "clipboard-write"]);
		await guest.page.evaluate(async function () { await navigator.clipboard.writeText(""); });
		const invite = guest.page.locator(".invite-copy__button");
		await invite.focus();
		await guest.page.keyboard.press("Enter");
		await expect(guest.page.locator(".invite-copy")).toContainText("Kopioitu!");
		expect(await guest.page.evaluate(async function () { return await navigator.clipboard.readText(); })).toMatch(new RegExp(`/r/${roomId}$`));
		await expect(guest.page.locator(".invite-copy")).not.toContainText("Kopioitu!", { timeout: 4000 });
		await guest.page.evaluate(async function () { await navigator.clipboard.writeText(""); });
		await invite.click();
		expect(await guest.page.evaluate(async function () { return await navigator.clipboard.readText(); })).toMatch(new RegExp(`/r/${roomId}$`));
		await expect(guest.page.locator(".app--reduced")).toHaveCount(1);
		await expect(host.page.locator(".app--reduced")).toHaveCount(0);
		await startGame([host.page, guest.page]);
		// During play the top bar has the link.
		await host.page.getByRole("button", { name: "Kopioi kutsulinkki" }).click();
		await expect(host.page.getByRole("button", { name: "Linkki kopioitu!" })).toBeVisible();
		expect(await host.page.evaluate(async function () { return await navigator.clipboard.readText(); })).toMatch(new RegExp(`/r/${roomId}$`));
		// The dice tumble in the option buttons, except for the player whose system prefers reduced motion.
		await rollWith(request, await activeOf([host.page, guest.page]), roomId, [3, 4, 1, 5], "first");
		await expect(host.page.locator(".options--rolling")).toHaveCount(1);
		await expect(guest.page.locator(".turn-controls__live .option").first()).toBeVisible();
		await expect(guest.page.locator(".options--rolling")).toHaveCount(0);
		await host.page.getByRole("button", { name: "Lopeta peli" }).click();
		await host.page.getByRole("button", { name: "Kyllä" }).click();
		await expect(host.page.getByRole("button", { name: "Uusi ilta" })).toBeVisible();
		await expect(host.page.getByRole("button", { name: "Takaisin aulaan" })).toBeVisible();
		await expect(guest.page.getByRole("button", { name: "Uusi ilta" })).toHaveCount(0);
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("the browser remembers the name it used in each room and prefills the last one", async function ({ browser, request }) {
	const first = await createRoom(request);
	const second = await createRoom(request);
	// The host keeps the first lobby alive while the player visits the second room.
	const host = await join(browser, first, "Isäntä");
	const player = await join(browser, first, "Aino");
	try {
		await player.page.goto(`/r/${second}`);
		await expect(player.page.getByLabel("Millä nimellä tilaat?")).toHaveValue("Aino");
		await player.page.getByLabel("Millä nimellä tilaat?").fill("Bertta");
		await player.page.getByRole("button", { name: "Liity seuraan" }).click();
		await expect(player.page.locator(".lobby")).toBeVisible();
		await player.page.goto(`/r/${first}`);
		await expect(player.page.locator(".lobby")).toBeVisible();
		const names = await player.page.evaluate(function (ids) { return ids.map(id => localStorage.getItem(`takahuone:name:${id}`)); }, [first, second]);
		expect(names).toEqual(["Aino", "Bertta"]);
	}
	finally { await player.context.close(); await host.context.close(); }
});

test("confirms a double in two hops and keeps the result for players and spectators", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Aino", undefined, MOTION);
	const guest = await join(browser, roomId, "Benjamin", undefined, MOTION);
	const contexts = [host.context, guest.context];
	try {
		await startGame([host.page, guest.page]);
		const active = await activeOf([host.page, guest.page]);
		const activeName = active === host.page ? "Aino" : "Benjamin";
		const other = active === host.page ? guest.page : host.page;
		await other.emulateMedia({ reducedMotion: "reduce" });
		const spectator = await join(browser, roomId, "Ceci", { width: 375, height: 844 }, MOTION);
		contexts.push(spectator.context);

		for (const page of [active, other, spectator.page]) {
			await page.evaluate(function () {
				const animate = Element.prototype.animate;
				Element.prototype.animate = function (frames, options) {
					const animation = animate.call(this, frames, options);
					if (this instanceof HTMLElement && this.classList.contains("pint") && Array.isArray(frames)) {
						const landings = frames
							.filter(frame => typeof frame.transform === "string" && !frame.transform.includes("scale"))
							.map(frame => Number.parseFloat(String(frame.transform).slice("translateY(".length)));
						this.dataset.hopLandings = JSON.stringify(landings);
					}
					if (this instanceof HTMLElement && this.classList.contains("pub__landing")) {
						this.dataset.flashDelay = String(animation.effect?.getTiming().delay);
					}
					return animation;
				};
			});
		}

		await rollWith(request, active, roomId, [6, 4, 5, 5], "first");
		await choose(active, "10 ja 10");
		for (const page of [active, other, spectator.page]) {
			const moved = page.locator('.pub--10 [data-round="2"].pub__round--moved .pint');
			await expect(moved).toBeVisible();
			await expect(page.locator(".turn-controls__result")).toHaveText(`${activeName} eteni: Ruma +2.`);
			const landings = await moved.getAttribute("data-hop-landings");
			const flashes = page.locator(".pub--10 .pub__landing[data-flash-delay]");
			const offset = await moved.evaluate(function (pint) {
				const glass = pint.getBoundingClientRect();
				const round = pint.parentElement!.getBoundingClientRect();
				return glass.left + glass.width / 2 - (round.left + round.width / 2);
			});
			expect(offset).toBeGreaterThan(0);
			if (page === other) {
				expect(landings).toBeNull();
				await expect(flashes).toHaveCount(0);
			}
			else {
				const positions = JSON.parse(landings ?? "[]") as number[];
				expect(positions).toHaveLength(5);
				expect(positions[0]).toBeGreaterThan(positions[1]!);
				expect(positions[1]).toBeGreaterThan(0);
				expect(positions[2]).toBe(positions[1]);
				expect(positions.slice(3)).toEqual([0, 0]);
				await expect(flashes).toHaveCount(2);
				const first = page.locator('.pub--10 [data-round="1"] .pub__landing');
				const second = page.locator('.pub--10 [data-round="2"] .pub__landing');
				const firstDelay = Number(await first.getAttribute("data-flash-delay"));
				const secondDelay = Number(await second.getAttribute("data-flash-delay"));
				expect(firstDelay).toBeGreaterThan(0);
				expect(secondDelay).toBeGreaterThan(firstDelay);
			}
		}

		await spectator.page.reload();
		await expect(spectator.page.locator(".turn-controls__result")).toHaveText(`${activeName} eteni: Ruma +2.`);
		await expect(spectator.page.locator(".pint")).toBeVisible();
		expect(await spectator.page.locator(".pint").evaluate(pint => pint.getAnimations().length)).toBe(0);

		await rollWith(request, active, roomId, [3, 4, 1, 5], "Vielä yhdet!");
		await expect(spectator.page.locator(".pub__round--moved")).toHaveCount(0);
		await expect(spectator.page.locator(".turn-controls__result")).toHaveText(`${activeName} eteni: Ruma +2.`);
		await choose(active, "7 ja 6");
		await expect(spectator.page.locator(".turn-controls__result")).toHaveText(`${activeName} eteni: Plevna +1, Telakka +1.`);
		await active.getByRole("button", { name: "Taksi!", exact: true }).click();
		await expect(spectator.page.locator(".turn-controls__result")).toHaveText(`${activeName}: otti taksin.`);
	}
	finally {
		await Promise.all(contexts.map(context => context.close()));
	}
});

test("a double-click on Vielä yhdet does not also pick the option that appears under it", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const host = await join(browser, roomId, "Isäntä");
	const guest = await join(browser, roomId, "Vieras");
	try {
		await startGame([host.page, guest.page]);
		const page = await activeOf([host.page, guest.page]);
		await playTurn(request, page, roomId, [[[1, 2, 3, 4], "3 ja 7"]]);
		await forceDice(request, roomId, [3, 4, 1, 5]);
		// Click the roll button, then click whatever option appears first, as fast as the page can.
		await page.evaluate(function () {
			const observer = new MutationObserver(function () {
				const option = document.querySelector<HTMLButtonElement>(".turn-controls__live [data-option]:not(:disabled)");
				if (option) { observer.disconnect(); option.click(); }
			});
			observer.observe(document.body, { childList: true, subtree: true });
			[...document.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === "Vielä yhdet!")?.click();
		});
		await expect(page.locator(".options--armed")).toBeVisible();
		await expect(page.locator(".turn-controls__live .option")).not.toHaveCount(0);
		await expect(page.getByRole("button", { name: "Taksi!", exact: true })).toHaveCount(0);
		await choose(page, "7 ja 6");
	}
	finally { await host.context.close(); await guest.context.close(); }
});

test("the board grows with a taller window and still fits without scrolling", async function ({ browser, request }) {
	const roomId = await createRoom(request);
	const tall = await join(browser, roomId, "Pitkä", { width: 1480, height: 1100 });
	const laptop = await join(browser, roomId, "Kannettava", { width: 1280, height: 800 });
	try {
		await startGame([tall.page, laptop.page]);
		function measure(page: Page): Promise<{ round: number; overflow: number }> {
			return page.evaluate(function () {
				return { round: document.querySelector(".pub__round")!.getBoundingClientRect().height, overflow: document.documentElement.scrollHeight - innerHeight };
			});
		}
		const [big, small] = [await measure(tall.page), await measure(laptop.page)];
		expect(big.round).toBeGreaterThan(small.round + 10);
		expect(big.overflow).toBeLessThanOrEqual(0);
		expect(small.overflow).toBeLessThanOrEqual(0);
	}
	finally { await tall.context.close(); await laptop.context.close(); }
});
