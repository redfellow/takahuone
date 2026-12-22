import { expect, test } from "@playwright/test";
import { activeOf, addComputers, closeAll, createRoom, forceCards, join, startGame } from "./helpers";

test.afterEach(closeAll);

/** Aino and Eero hold fries, sausages and burgers, and so does the open card. Nobody has black sausage. */
const KITCHEN = [0, 3, 15];
/** One portion of fries or two of black sausage. */
const FRIES_OR_BLACK = 6;
/** One portion of black sausage or more of something else. */
const ONE_BLACK = 22;
const SLEEPY_GULL = 30;

test("the front page offers the game and the lobby lets players choose a character", async function ({ browser, request, page }) {
	await page.goto("/");
	await expect(page.locator(".front-card").getByText("Snägäri", { exact: true })).toBeVisible();
	const room = await createRoom(request);
	const aino = await join(browser, room, "Aino");
	const eero = await join(browser, room, "Eero");
	await eero.getByRole("button", { name: "Hahmo 12", exact: true }).click();
	await expect(eero.getByRole("button", { name: "Hahmo 12", exact: true })).toHaveAttribute("aria-pressed", "true");
	await expect(aino.getByRole("button", { name: "Hahmo 12", exact: true })).toHaveCount(0);
	await aino.getByRole("button", { name: "Miten pelataan?" }).click();
	await expect(aino.getByRole("dialog").getByText("Nirso lokki")).toBeVisible();
	await aino.keyboard.press("Escape");
	await expect(aino.getByRole("button", { name: /^Leppoisa/ })).toHaveAttribute("aria-pressed", "true");
	await aino.getByRole("button", { name: /^Kova/ }).click();
	await expect(eero.getByText("Tietokonemyyjät: Kova")).toBeVisible();
});

test("a player sees every card but their own, and the bell reveals it", async function ({ browser, request }) {
	const room = await createRoom(request);
	const pages = [await join(browser, room, "Aino"), await join(browser, room, "Eero"), await join(browser, room, "Satu")];
	const [aino, eero, satu] = pages as [typeof pages[0] & object, typeof pages[0] & object, typeof pages[0] & object];
	await forceCards(request, room, [...KITCHEN, FRIES_OR_BLACK], true);
	await startGame(pages);
	for (const page of pages) {
		await expect(page.locator(".card--hidden")).toHaveCount(1);
		await expect(page.locator(".seat--mine .card--hidden")).toBeVisible();
	}
	// Nobody has sold anything yet, so there is nothing to ring about.
	await expect(aino.getByRole("button", { name: "Soita kelloa" })).toHaveCount(0);
	await aino.getByRole("button", { name: "Ota tilaus" }).click();
	await aino.getByRole("button", { name: "Myy 2 × Mustamakkara" }).click();
	await expect(eero.getByRole("listitem", { name: /^Mustamakkara: tilattu 2, keittiössä näkyy 0/ })).toHaveClass(/dish--over/);
	await expect(eero.getByRole("listitem", { name: /^Mustamakkara/ })).toContainText("2 yli!");
	await satu.getByRole("button", { name: "Liikaa" }).click();
	await expect(satu.getByRole("button", { name: "Liikaa" })).toHaveAttribute("aria-pressed", "true");
	await eero.getByRole("button", { name: /Soita kelloa/ }).click();
	for (const page of pages) {
		const result = page.getByRole("dialog");
		await expect(result.getByRole("heading", { name: "Liikaa myyty!" })).toBeVisible();
		await expect(result).toContainText("Aino saa 1 haukun.");
		await expect(result).toContainText("Oikein veikkasi: Satu");
		await expect(result.locator(".card--hidden")).toHaveCount(0);
		await result.getByRole("button", { name: "Takaisin hommiin" }).click();
		await expect(page.locator(".grill__status")).toContainText("Kierros 2");
		await expect(page.locator(".grill__status")).toContainText("Seuraavat haukut: 2");
	}
});

test("a gull turns an order around, and its player answers for it", async function ({ browser, request }) {
	const room = await createRoom(request);
	const aino = await join(browser, room, "Aino");
	const eero = await join(browser, room, "Eero");
	await forceCards(request, room, [...KITCHEN, FRIES_OR_BLACK, SLEEPY_GULL], true);
	await startGame([aino, eero]);
	await expect(aino.locator(".seat--open")).toBeVisible();
	await aino.getByRole("button", { name: "Ota tilaus" }).click();
	await aino.getByRole("button", { name: "Myy 1 × Ranskalaiset" }).click();
	await eero.getByRole("button", { name: "Ota tilaus" }).click();
	await eero.getByRole("button", { name: "Käännä 1 × Ranskalaiset, tilalle 2 × Mustamakkara" }).click();
	await expect(aino.locator(".ticket--turned")).toHaveCount(1);
	await aino.getByRole("button", { name: /Soita kelloa/ }).click();
	await expect(eero.getByRole("dialog")).toContainText("Eero saa 1 haukun.");
});

test("one over what a player sees is only a maybe", async function ({ browser, request }) {
	const room = await createRoom(request);
	const aino = await join(browser, room, "Aino");
	const eero = await join(browser, room, "Eero");
	await forceCards(request, room, [...KITCHEN, ONE_BLACK], true);
	await startGame([aino, eero]);
	await aino.getByRole("button", { name: "Ota tilaus" }).click();
	await aino.getByRole("button", { name: "Myy 1 × Mustamakkara" }).click();
	const dish = eero.getByRole("listitem", { name: /^Mustamakkara/ });
	await expect(dish).toHaveClass(/dish--maybe/);
	await expect(dish).toContainText("1 yli, ehkä");
});

test("a match against computers ends with a winner and can be played again", async function ({ browser, request }) {
	const room = await createRoom(request);
	const page = await join(browser, room, "Aino");
	const errors: string[] = [];
	page.on("console", function (message) { if (message.type() === "error") { errors.push(message.text()); } });
	await addComputers(page, 3);
	await startGame([page]);
	const end = page.getByRole("button", { name: "Uusi yövuoro" });
	const close = page.getByRole("button", { name: "Takaisin hommiin" });
	await expect(async function () {
		const choice = page.locator(".turn--mine .turn__choices .button:enabled").last();
		if (await close.count()) { await close.click({ timeout: 500 }); }
		else if (await choice.count()) { await choice.click({ timeout: 500 }); }
		// The last bell's result opens over the final standings and is closed first.
		expect(await end.count()).toBe(1);
		expect(await close.count()).toBe(0);
	}).toPass({ timeout: 50000, intervals: [50] });
	await expect(page.locator(".standings__table tbody tr")).toHaveCount(4);
	await expect(page.locator(".standings__title")).toContainText(/sankari|jakavat/);
	await end.click();
	await expect(page.locator(".grill__status")).toContainText("Kierros");
	expect(errors).toEqual([]);
});

test("six sellers fit on a phone without scrolling sideways, and the choices stay in sight", async function ({ browser, request }) {
	const room = await createRoom(request);
	const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };
	const pages = [];
	for (const name of ["Aino", "Eero", "Satu", "Ville", "Olli", "Meri-Tuulikki"]) { pages.push(await join(browser, room, name, phone)); }
	await forceCards(request, room, [...KITCHEN, 9, 20, 5, FRIES_OR_BLACK], true);
	await startGame(pages);
	const page = await activeOf(pages);
	expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
	await expect(page.getByRole("button", { name: "Ota tilaus" })).toBeInViewport({ ratio: 1 });
	await page.getByRole("button", { name: "Ota tilaus" }).click();
	await expect(page.locator(".turn__portion").last()).toBeInViewport({ ratio: 1 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
	await page.locator(".turn__portion").last().click();
	const next = await activeOf(pages);
	await next.getByRole("button", { name: /Soita kelloa/ }).click();
	const dialog = next.getByRole("dialog");
	await expect(dialog).toBeVisible();
	expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
});

test("the tutorial explains the first choices", async function ({ browser, request }) {
	const room = await createRoom(request);
	const aino = await join(browser, room, "Aino", {}, true);
	const eero = await join(browser, room, "Eero");
	await forceCards(request, room, [...KITCHEN, FRIES_OR_BLACK], true);
	await startGame([aino, eero]);
	await expect(aino.locator(".lesson")).toContainText("Tavoite: vältä haukut");
	await aino.getByRole("button", { name: "Selvä" }).click();
	await expect(aino.locator(".lesson")).toContainText("Ota tilaus");
	await aino.getByRole("button", { name: "Ota tilaus" }).click();
	await expect(aino.locator(".lesson")).toContainText("Valitse ruoka");
	await expect(eero.locator(".lesson")).toHaveCount(0);
});
