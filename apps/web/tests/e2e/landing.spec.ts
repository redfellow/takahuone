import { expect, test, type Locator, type Page } from "@playwright/test";

async function tabTo(page: Page, control: Locator): Promise<void> {
	const focused = control.and(page.locator(":focus"));
	for (let step = 0; step < 12 && !(await focused.count()); step += 1) {
		await page.keyboard.press("Tab");
	}
	await expect(focused).toHaveCount(1);
}

function gamePicker(page: Page): Locator {
	return page.getByRole("group", { name: "Valitse peli" });
}

function playerName(page: Page): Locator {
	return page.getByRole("textbox", { name: "Millä nimellä pelaat?" });
}

function createButton(page: Page): Locator {
	return page.getByRole("button", { name: "Kokoa porukka" });
}

test("Takahuone creates and lists both games, and each invite keeps its own look", async function ({ page, context, browser }, testInfo) {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1, name: "Takahuone" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Takahuone", exact: true })).toBeVisible();
	const picker = gamePicker(page);
	await expect(picker).toBeVisible();

	const sections = page.getByRole("navigation", { name: "Etusivun osiot" });
	await expect(sections.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/redfellow/takahuone");
	await expect(page.locator(".front__footer")).toContainText("v1.1.4");
	await tabTo(page, sections.getByRole("link", { name: "Pelit", exact: true }));
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/#pelit$/);
	await expect(page.getByRole("form", { name: "Valitse peli" })).toBeFocused();
	await page.goto("/");

	// Enter a name, choose a game with the native radio keys, and create without a pointer.
	await tabTo(page, playerName(page));
	await page.keyboard.type("Aino Takahuone");
	await expect(createButton(page)).toBeDisabled();
	await tabTo(page, picker.getByRole("radio"));
	await page.keyboard.press("ArrowRight");
	await expect(picker.getByRole("radio", { name: "Örkkipokka", exact: true })).toBeChecked();
	await page.keyboard.press("ArrowLeft");
	await expect(picker.getByRole("radio", { name: "Vielä yhdet", exact: true })).toBeChecked();
	await tabTo(page, createButton(page));
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/\/r\/[^/]+$/);
	await expect(page.getByRole("heading", { name: "Kuka lähtee kierrokselle?" })).toBeVisible();
	await expect(page.locator(".lobby")).toContainText("Aino Takahuone");
	const vielaInvite = new URL(page.url()).pathname;

	// Keep the other host in a separate profile while both lobbies are open.
	const roachContext = await browser.newContext();
	try {
		const roachHost = await roachContext.newPage();
		await roachHost.goto("/");
		await gamePicker(roachHost).getByText("Örkkipokka", { exact: true }).click();
		await expect(createButton(roachHost)).toBeDisabled();
		await playerName(roachHost).fill("Reiska Takahuone");
		await createButton(roachHost).click();
		await expect(roachHost).toHaveURL(/\/r\/[^/]+$/);
		await expect(roachHost.getByRole("heading", { name: "Pöytä on katettu." })).toBeVisible();
		await expect(roachHost.locator(".lobby")).toContainText("Reiska Takahuone");
		await roachHost.getByRole("button", { name: /Herrasmiespokeri/ }).click();
		await expect(roachHost.locator(".app")).toHaveClass(/theme--herrasmiespokeri/);
		const roachInvite = new URL(roachHost.url()).pathname;

		const vielaHeader = page.locator(".room-topbar");
		const roachHeader = roachHost.locator(".room-topbar");
		expect((await roachHeader.boundingBox())!.height).toBe((await vielaHeader.boundingBox())!.height);
		await roachContext.grantPermissions(["clipboard-read", "clipboard-write"]);
		const inviteButton = roachHost.locator(".lobby .invite-copy__button");
		await inviteButton.click();
		await expect(inviteButton).toHaveAttribute("data-copied", "true");
		await expect(inviteButton).toHaveCSS("border-top-color", "rgb(208, 169, 78)");
		expect(await roachHost.evaluate(() => navigator.clipboard.readText())).toBe(roachHost.url());
		await roachHost.screenshot({ path: testInfo.outputPath("roachlike-lobby.png"), fullPage: true, animations: "disabled" });
		await expect(inviteButton).toHaveAttribute("data-copied", "false", { timeout: 4000 });
		await roachHost.evaluate(function () {
			Object.defineProperty(navigator.clipboard, "writeText", {
				configurable: true,
				value: function () { return Promise.reject(new Error("Clipboard blocked")); }
			});
		});
		await inviteButton.click();
		await expect(roachHost.getByRole("alert")).toContainText(roachHost.url());
		await expect(inviteButton).toHaveAttribute("data-copied", "false");
		await page.screenshot({ path: testInfo.outputPath("viela-lobby.png"), fullPage: true, animations: "disabled" });

		const roachGuest = await context.newPage();
		await roachGuest.addInitScript(function () {
			Math.random = () => Number(localStorage.getItem("test:invite-draw") ?? 0.45);
		});
		await roachGuest.goto("/");
		await expect(roachGuest.getByRole("heading", { name: "Avoimet pöydät" })).toBeVisible();
		await expect(roachGuest.locator(`.open-room[href="${vielaInvite}"]`)).toHaveAccessibleName(/(?=.*Vielä yhdet)(?=.*Aino Takahuone)/);
		const roachLink = roachGuest.locator(`.open-room[href="${roachInvite}"]`);
		// Each game is listed in its own colours.
		const grounds = await Promise.all([vielaInvite, roachInvite].map(invite => roachGuest.locator(`.open-room[href="${invite}"] .open-room__game`).evaluate(badge => getComputedStyle(badge).backgroundColor)));
		expect(new Set(grounds).size).toBe(2);
		await expect(roachLink).toHaveAccessibleName(/(?=.*Örkkipokka)(?=.*Reiska Takahuone)/);
		await roachGuest.screenshot({ path: testInfo.outputPath("takahuone-desktop.png"), fullPage: true, animations: "disabled" });

		await roachLink.click();
		await expect(roachGuest).toHaveURL(roachInvite);
		await roachGuest.clock.install({ time: new Date("2026-12-16T12:00:00Z") });
		await roachGuest.clock.pauseAt(new Date("2026-12-16T12:01:00Z"));
		await roachGuest.reload();
		await expect(roachGuest.locator(".landing.theme--herrasmiespokeri")).toBeVisible();
		await expect(roachGuest.getByRole("img", { name: "Herrasmiespokeri" })).toBeVisible();
		await expect(roachGuest.getByRole("textbox", { name: "Millä nimellä sinua kirotaan?" })).toHaveValue("Aino Takahuone");
		await expect(roachGuest.getByRole("button", { name: /^Liity pöytään/ })).toBeEnabled();
		await expect(gamePicker(roachGuest)).toHaveCount(0);
		const currentArt = roachGuest.locator(".landing__art-frame:not(.landing__art-frame--outgoing)");
		const featured = currentArt.locator(".hero-card:not(.hero-card--back)");
		await expect(featured.locator("strong")).toHaveText("Murre");
		await expect(featured.locator("img")).toHaveAttribute("src", /\/card-faces\/murre\.png$/);
		await expect(featured.locator(".hero-card__serial")).toHaveText("04 / 08 — EPÄILYTTÄVÄ KARVAKORVA");
		const stamp = currentArt.locator(".stamp");
		await expect(stamp).toContainText("100%");
		await expect(stamp).toContainText("NAKIN PERÄÄN");
		await expect(stamp).toHaveCSS("color", "rgb(191, 231, 143)");
		await roachGuest.evaluate(() => localStorage.setItem("test:invite-draw", "0.01"));
		await roachGuest.getByRole("textbox", { name: "Millä nimellä sinua kirotaan?" }).fill("Aino");
		await expect(featured.locator("strong")).toHaveText("Murre");
		await roachGuest.screenshot({ path: testInfo.outputPath("herrasmiespokeri-invite.png"), fullPage: true, animations: "disabled" });
		await roachGuest.clock.runFor(5999);
		await expect(featured.locator("strong")).toHaveText("Murre");
		await roachGuest.clock.runFor(1);
		await expect(featured.locator("strong")).toHaveText("Lurkki");
		const fadingArt = roachGuest.locator(".landing__art-frame--outgoing");
		await expect(fadingArt).toContainText("Murre");
		await expect(fadingArt).toHaveCSS("animation-duration", "0.25s");
		const midpoint = await fadingArt.evaluate(function (frame) {
			const [animation] = frame.getAnimations();
			if (!animation) {
				return null;
			}
			animation.pause();
			animation.currentTime = 125;
			return { opacity: getComputedStyle(frame).opacity, visibility: getComputedStyle(frame).visibility };
		});
		expect(midpoint).toEqual({ opacity: "0.5", visibility: "visible" });
		await roachGuest.emulateMedia({ reducedMotion: "reduce" });
		await expect(fadingArt).toHaveCSS("display", "none");
		await roachGuest.emulateMedia({ reducedMotion: "no-preference" });
		await expect(featured.locator(".hero-card__serial")).toHaveText("05 / 08 — EPÄILYTTÄVÄ HERRASMIES");
		await expect(stamp).toContainText("EPÄLUOTETTAVA");
		await expect(roachGuest.getByRole("textbox", { name: "Millä nimellä sinua kirotaan?" })).toHaveValue("Aino");
		await roachGuest.clock.runFor(24000);
		await expect(featured.locator("strong")).toHaveText("Härvääjä");
		await roachGuest.reload();
		await expect(featured.locator("strong")).toHaveText("Härvääjä");
		const portrait = featured.locator("img");
		await expect(portrait).toHaveAttribute("src", /\/card-faces\/harvaaja\.png$/);
		await expect.poll(() => portrait.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(480);
		await expect(featured.locator(".hero-card__serial")).toHaveText("01 / 08 — EPÄILYTTÄVÄ HERRASMIES");
		await expect(stamp).toContainText("EPÄLUOTETTAVA");
		await expect(stamp).not.toHaveClass(/stamp--murre/);

		const roachVolume = roachGuest.locator(".room-topbar").getByRole("slider", { name: "Äänet" });
		await Promise.all([
			roachGuest.waitForRequest(request => request.url().endsWith("/audio/ui-click-01.mp3")),
			roachVolume.press("ArrowLeft")
		]);
		await expect(roachVolume).toHaveValue("95");

		const vielaGuest = await roachContext.newPage();
		await vielaGuest.goto("/");
		await expect(gamePicker(vielaGuest).getByRole("radio", { name: "Örkkipokka", exact: true })).toBeChecked();
		await expect(playerName(vielaGuest)).toHaveValue("Reiska Takahuone");
		await vielaGuest.locator(`.open-room[href="${vielaInvite}"]`).click();
		await expect(vielaGuest).toHaveURL(vielaInvite);
		await vielaGuest.reload();
		await expect(vielaGuest.getByRole("img", { name: "Vielä yhdet" })).toBeVisible();
		await expect(vielaGuest.getByRole("textbox", { name: "Millä nimellä tilaat?" })).toHaveValue("Reiska Takahuone");
		await expect(vielaGuest.getByRole("button", { name: "Liity seuraan", exact: true })).toBeEnabled();
		await expect(gamePicker(vielaGuest)).toHaveCount(0);
		const volume = vielaGuest.locator(".room-topbar").getByRole("slider", { name: "Äänet" });
		await expect(volume).toHaveValue("60");
		await vielaGuest.evaluate(function () {
			const root = document.documentElement;
			root.dataset.landPreviews = "0";
			window.addEventListener("viela:sound", function (event) {
				if (event instanceof CustomEvent && event.detail?.sound === "land") {
					root.dataset.landPreviews = String(Number(root.dataset.landPreviews) + 1);
				}
			});
		});
		const previewCount = vielaGuest.locator("html");
		await volume.press("Home");
		await expect(volume).toHaveValue("0");
		await expect(previewCount).toHaveAttribute("data-land-previews", "0");
		await volume.press("End");
		await expect(volume).toHaveValue("100");
		await expect(previewCount).toHaveAttribute("data-land-previews", "1");
		await vielaGuest.getByRole("button", { name: "Liity seuraan", exact: true }).click();
		await expect(vielaGuest.getByRole("heading", { name: "Kuka lähtee kierrokselle?" })).toBeVisible();
		await expect(volume).toHaveValue("100");
		await vielaGuest.reload();
		await expect(volume).toHaveValue("100");
	}
	finally { await roachContext.close(); }
});

test.describe("Takahuone on a phone", function () {
	test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

	test("the picker and create controls are reachable without horizontal scrolling", async function ({ page }, testInfo) {
		await page.goto("/");
		await expect(page.getByRole("heading", { level: 1, name: "Takahuone" })).toBeVisible();
		await page.getByRole("navigation", { name: "Etusivun osiot" }).getByRole("link", { name: "Avoimet pöydät" }).tap();
		await expect(page).toHaveURL(/#avoimet$/);
		const rooms = page.getByRole("region", { name: "Avoimet pöydät" });
		await expect(rooms).toBeFocused();
		await expect(rooms).toBeInViewport({ ratio: 1 });
		await page.goto("/");
		const picker = gamePicker(page);
		await picker.getByAltText("Vielä yhdet", { exact: true }).tap();
		await expect(picker.getByRole("radio", { name: "Vielä yhdet", exact: true })).toBeChecked();
		await picker.getByText("Örkkipokka", { exact: true }).tap();
		await expect(picker.getByRole("radio", { name: "Örkkipokka", exact: true })).toBeChecked();
		await page.reload();
		await expect(picker.getByRole("radio", { name: "Örkkipokka", exact: true })).toBeChecked();
		const name = playerName(page);
		await name.tap();
		await name.fill("Kännykkä-Kaisa");
		const create = createButton(page);
		await create.scrollIntoViewIfNeeded();
		await expect(create).toBeInViewport({ ratio: 1 });
		const pageWidth = await page.evaluate(async function () {
			await document.fonts.ready;
			return Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
		});
		expect(pageWidth).toBe(390);
		await page.screenshot({ path: testInfo.outputPath("takahuone-mobile-reduced-motion.png"), fullPage: true });
		await create.tap();
		await expect(page.getByRole("heading", { name: "Pöytä on katettu." })).toBeVisible();
		await expect(page.locator(".room-topbar").getByRole("slider", { name: "Äänet" })).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
		await page.screenshot({ path: testInfo.outputPath("roachlike-lobby-phone.png"), fullPage: true });
	});
});

test("the games stand side by side in twos and the whole form is in sight on a laptop, and the page grows on a big screen", async function ({ page }) {
	await page.setViewportSize({ width: 1440, height: 800 });
	await page.goto("/");
	const cards = page.locator(".front-card");
	await expect(cards.first()).toBeVisible();
	const tops = await cards.evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
	expect(new Set(tops).size).toBe(Math.ceil(tops.length / 2));
	const create = page.getByRole("button", { name: "Kokoa porukka" });
	await expect(create).toBeInViewport({ ratio: 1 });
	const ordinary = (await create.boundingBox())!.height;
	await page.setViewportSize({ width: 2800, height: 1500 });
	await expect.poll(async () => (await create.boundingBox())!.height / ordinary).toBeCloseTo(1.4, 1);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
