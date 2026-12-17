// The host changes the room's game in the lobby; everyone stays connected and the room keeps each game's choices.
import { expect, test, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";

const ROACHLIKE_ROOM = "**/games/roachlike/src/web/room.tsx*";
const VIELA_HEADING = "Kuka lähtee kierrokselle?";
const ROACHLIKE_HEADING = "Pöytä on katettu.";

async function createRoom(request: APIRequestContext, gameId: string): Promise<string> {
	const response = await request.post("/api/rooms", { data: { gameId } });
	expect(response.ok()).toBe(true);
	return (await response.json() as { id: string }).id;
}
interface Person { context: BrowserContext; page: Page; sockets: () => number }
/** Opens the room in a browser profile of its own, so each person has their own seat, and counts the page's socket connections. */
async function join(browser: Browser, roomId: string, name: string, label: string, prepare?: (page: Page) => Promise<void>): Promise<Person> {
	const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
	const page = await context.newPage();
	let sockets = 0;
	page.on("websocket", function (socket) { if (socket.url().includes("/socket.io/")) { sockets++; } });
	// Örkkipokka greets a player's first turn with a short guide; it is not part of what these tests check.
	await page.addLocatorHandler(page.getByRole("heading", { name: "Pieni peliohje" }), async function () { await page.getByRole("button", { name: /^Selvä/ }).click(); });
	await prepare?.(page);
	await page.goto(`/r/${roomId}`);
	await page.getByLabel(label).fill(name);
	await page.getByRole("button", { name: /^Liity/ }).click();
	await expect(page.locator(".lobby")).toBeVisible();
	return { context, page, sockets: () => sockets };
}
async function changeGame(page: Page, name: string): Promise<void> {
	await page.getByRole("button", { name: "Vaihda peliä", exact: true }).click();
	await page.getByRole("dialog").getByRole("button", { name: new RegExp(`^${name}`) }).click();
}
async function returnToLobby(host: Page, everyone: readonly Page[]): Promise<void> {
	await host.getByRole("button", { name: "Takaisin pelin aulaan" }).click();
	await host.getByRole("dialog").getByRole("button", { name: "Kyllä" }).click();
	for (const page of everyone) { await expect(page.locator(".lobby")).toBeVisible(); }
}
async function readyUp(pages: readonly Page[], table: string): Promise<void> {
	for (const page of pages) { await page.getByRole("button", { name: "Olen valmis", exact: true }).click(); }
	for (const page of pages) { await expect(page.locator(table)).toBeVisible({ timeout: 10000 }); }
}
/** Styles that another game's stylesheet could disturb if it leaked out of its own class. */
async function lobbyLook(page: Page): Promise<string[]> {
	return await page.evaluate(function () {
		return [".app", ".lobby h1", ".lobby-player", ".button--primary"].map(function (selector) {
			const style = getComputedStyle(document.querySelector(selector)!);
			return `${selector}: ${style.fontFamily} ${style.fontSize} ${style.color} ${style.backgroundColor} ${style.borderRadius}`;
		});
	});
}

test("only the host can change the game, and the change keeps everyone connected through loading and a failed load", async function ({ browser, request }) {
	const roomId = await createRoom(request, "viela");
	let deliver: (() => void) | undefined;
	let failGuest = true;
	const host = await join(browser, roomId, "Aino", "Millä nimellä tilaat?", async function (page) {
		await page.route(ROACHLIKE_ROOM, async function (route) {
			await new Promise<void>(function (resolve) { deliver = resolve; });
			await route.continue();
		});
	});
	const guest = await join(browser, roomId, "Pekka", "Millä nimellä tilaat?", async function (page) {
		await page.route(ROACHLIKE_ROOM, async function (route) {
			if (failGuest) { await route.abort(); }
			else { await route.continue(); }
		});
	});
	try {
		await expect(host.page.getByRole("button", { name: "Vaihda peliä" })).toBeVisible();
		await expect(guest.page.locator(".lobby-player")).toHaveCount(2);
		await expect(guest.page.getByRole("button", { name: "Vaihda peliä" })).toHaveCount(0);
		await host.page.evaluate(function () { (window as unknown as { stayed: boolean }).stayed = true; });

		// Two people fit at the new table, so nothing is asked.
		await changeGame(host.page, "Örkkipokka");
		await expect(host.page.getByRole("status").filter({ hasText: "Vaihdetaan peliä…" })).toBeVisible();
		await expect(host.page.getByRole("heading", { name: VIELA_HEADING })).toBeVisible();
		await expect(host.page.getByRole("button", { name: "Olen valmis", exact: true })).toBeDisabled();
		await expect(guest.page.getByRole("alert").filter({ hasText: "Uuden pelin lataaminen epäonnistui." })).toBeVisible();
		await expect(guest.page.getByRole("heading", { name: VIELA_HEADING })).toBeVisible();

		await expect.poll(() => deliver).toBeDefined();
		deliver!();
		await expect(host.page.getByRole("heading", { name: ROACHLIKE_HEADING })).toBeVisible();
		await expect(host.page.getByRole("button", { name: "Olen valmis", exact: true })).toBeEnabled();
		failGuest = false;
		await guest.page.getByRole("button", { name: "Yritä uudelleen" }).click();
		await expect(guest.page.getByRole("heading", { name: ROACHLIKE_HEADING })).toBeVisible();
		await expect(guest.page.locator(".app__footer")).toContainText("Isäntä vaihtoi peliä.");

		expect(await host.page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
		expect([host.sockets(), guest.sockets()]).toEqual([1, 1]);
		await expect(guest.page).toHaveURL(`/r/${roomId}`);
	}
	finally {
		await host.context.close();
		await guest.context.close();
	}
});

test("the host is asked first when the change sends a computer player away", async function ({ browser, request }) {
	const roomId = await createRoom(request, "roachlike");
	const host = await join(browser, roomId, "Aino", "Millä nimellä sinua kirotaan?");
	try {
		await host.page.getByRole("button", { name: "Lisää tietokonepelaaja" }).click();
		await expect(host.page.locator(".lobby-player")).toHaveCount(2);
		await changeGame(host.page, "Vielä yhdet");
		const dialog = host.page.getByRole("dialog");
		await expect(dialog).toContainText("Vaihdetaanko peliksi Vielä yhdet? Tietokonepelaaja lähtee pöydästä.");
		await dialog.getByRole("button", { name: "Peruuta" }).click();
		await expect(host.page.getByRole("heading", { name: ROACHLIKE_HEADING })).toBeVisible();
		await expect(host.page.locator(".lobby-player")).toHaveCount(2);

		await changeGame(host.page, "Vielä yhdet");
		await dialog.getByRole("button", { name: "Kyllä" }).click();
		await expect(host.page.getByRole("heading", { name: VIELA_HEADING })).toBeVisible();
		await expect(host.page.locator(".lobby-player")).toHaveCount(1);
		await expect(host.page.locator(".app__footer")).toContainText("lähti, koska tässä pelissä ei ole tietokonepelaajia.");
	}
	finally {
		await host.context.close();
	}
});

test("a night of Vielä yhdet, then Örkkipokka, then Vielä yhdet again keeps the portraits, drinks, mode and look", async function ({ browser, request }) {
	const roomId = await createRoom(request, "viela");
	const host = await join(browser, roomId, "Aino", "Millä nimellä tilaat?");
	const guest = await join(browser, roomId, "Pekka", "Millä nimellä tilaat?");
	const pages = [host.page, guest.page];
	try {
		await expect(host.page.locator(".lobby-player")).toHaveCount(2);
		await host.page.getByRole("button", { name: /^Varattu pöytä/ }).click();
		await expect(host.page.getByRole("button", { name: /^Varattu pöytä/ })).toHaveAttribute("aria-pressed", "true");
		await host.page.getByRole("button", { name: "Hahmo 5", exact: true }).click();
		await expect(host.page.getByRole("button", { name: "Hahmo 5", exact: true })).toHaveAttribute("aria-pressed", "true");
		await guest.page.getByRole("button", { name: "Tumma", exact: true }).click();
		await expect(guest.page.getByRole("button", { name: "Tumma", exact: true })).toHaveAttribute("aria-pressed", "true");
		const firstLook = await lobbyLook(host.page);

		await readyUp(pages, ".board");
		await returnToLobby(host.page, pages);
		await changeGame(host.page, "Örkkipokka");
		for (const page of pages) { await expect(page.getByRole("heading", { name: ROACHLIKE_HEADING })).toBeVisible(); }
		await readyUp(pages, ".table");
		await returnToLobby(host.page, pages);
		await changeGame(host.page, "Vielä yhdet");
		for (const page of pages) { await expect(page.getByRole("heading", { name: VIELA_HEADING })).toBeVisible(); }

		await expect(host.page.getByRole("button", { name: /^Varattu pöytä/ })).toHaveAttribute("aria-pressed", "true");
		await expect(host.page.getByRole("button", { name: "Hahmo 5", exact: true })).toHaveAttribute("aria-pressed", "true");
		await expect(guest.page.getByRole("button", { name: "Tumma", exact: true })).toHaveAttribute("aria-pressed", "true");
		expect(await lobbyLook(host.page)).toEqual(firstLook);
	}
	finally {
		await host.context.close();
		await guest.context.close();
	}
});

test("a table with a computer player moves to Kaamoskultakuume and back, and the characters chosen there are kept", async function ({ browser, request }) {
	const roomId = await createRoom(request, "roachlike");
	const host = await join(browser, roomId, "Aino", "Millä nimellä sinua kirotaan?");
	const guest = await join(browser, roomId, "Pekka", "Millä nimellä sinua kirotaan?");
	const pages = [host.page, guest.page];
	const character = host.page.getByRole("button", { name: "Hahmo 12", exact: true });
	try {
		await host.page.getByRole("button", { name: "Lisää tietokonepelaaja" }).click();
		await expect(guest.page.locator(".lobby-player")).toHaveCount(3);

		// Both games have computer players, so nobody leaves and nothing is asked.
		await changeGame(host.page, "Kaamoskultakuume");
		for (const page of pages) { await expect(page.getByRole("heading", { name: "Kämppä", exact: true })).toBeVisible(); }
		await expect(host.page.locator(".lobby-player")).toHaveCount(3);
		await character.click();
		await expect(character).toHaveAttribute("aria-pressed", "true");
		const firstLook = await lobbyLook(host.page);
		await readyUp(pages, ".camp");
		await expect(host.page.locator(".trail__digger")).toHaveCount(3);
		await returnToLobby(host.page, pages);

		await changeGame(host.page, "Örkkipokka");
		for (const page of pages) { await expect(page.getByRole("heading", { name: ROACHLIKE_HEADING })).toBeVisible(); }
		await changeGame(host.page, "Kaamoskultakuume");
		await expect(character).toHaveAttribute("aria-pressed", "true");
		await expect(host.page.locator(".lobby-player")).toHaveCount(3);
		expect(await lobbyLook(host.page)).toEqual(firstLook);

		await changeGame(host.page, "Vielä yhdet");
		await host.page.getByRole("dialog").getByRole("button", { name: "Kyllä" }).click();
		for (const page of pages) { await expect(page.getByRole("heading", { name: VIELA_HEADING })).toBeVisible(); }
		await expect(guest.page.locator(".lobby-player")).toHaveCount(2);
	}
	finally {
		await host.context.close();
		await guest.context.close();
	}
});
