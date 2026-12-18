import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { Store } from "@takahuone/kit/server";
import type { AccountState, PlayerProfile, RoomView } from "@takahuone/kit/protocol";
import { io } from "socket.io-client";
import sharp from "sharp";

const headers = { "x-takahuone": "account" };

function signedInCookie(subject: string): string {
	const store = new Store(process.env.TAKAHUONE_E2E_DB!);
	try {
		const nonce = randomUUID();
		const now = Date.now();
		store.accounts.challenge(nonce, "e2e", now);
		return store.accounts.signIn(subject, nonce, "e2e", undefined, now, now + 86_400_000)!;
	}
	finally { store.close(); }
}

async function installSession(context: BrowserContext, baseURL: string, subject: string): Promise<void> {
	await context.addCookies([{ name: "takahuone-session", value: signedInCookie(subject), url: baseURL, httpOnly: true, sameSite: "Strict" }]);
}

async function stubGoogle(page: Page, baseURL: string, subject: string): Promise<void> {
	await page.route("https://accounts.google.com/gsi/client**", async function (route) {
		await route.fulfill({ contentType: "application/javascript", body: `
			window.google = { accounts: { id: {
				initialize(options) { this.callback = options.callback; },
				renderButton(element) {
					const button = document.createElement('button');
					button.textContent = 'Kirjaudu Googlella';
					button.addEventListener('click', () => this.callback({ credential: 'fixture' }));
					element.append(button);
				}
			} } };
		` });
	});
	await page.route("**/api/account/google", async function (route) {
		await installSession(page.context(), baseURL, subject);
		const response = await page.context().request.get("/api/account");
		const account = await response.json() as AccountState;
		await route.fulfill({ json: { profile: account.profile } });
	});
}

async function finishGame(baseURL: string, roomId: string, first: { name: string; cookie: string }, second: { name: string; cookie: string }): Promise<void> {
	const peers = [first, second].map(player => ({
		...player,
		socket: io(baseURL, { transports: ["websocket"], extraHeaders: { cookie: player.cookie } }),
		state: undefined as RoomView | undefined
	}));
	try {
		for (const peer of peers) {
			peer.socket.on("state", function (state: RoomView) { peer.state = state; });
			expect(await peer.socket.timeout(3000).emitWithAck("join", { roomId, name: peer.name })).toMatchObject({ ok: true });
		}
		for (const peer of peers) {
			await expect.poll(() => peer.state?.members.length).toBe(2);
			expect(await peer.socket.timeout(3000).emitWithAck("command", { id: randomUUID(), revision: peer.state!.revision, action: { kind: "ready", ready: true } })).toMatchObject({ ok: true });
		}
		const host = peers[0]!;
		await expect.poll(() => host.state?.running).toBe(true);
		expect(await host.socket.timeout(3000).emitWithAck("command", { id: randomUUID(), revision: host.state!.revision, action: { kind: "lobby", endRunning: true } })).toMatchObject({ ok: true });
	}
	finally {
		for (const peer of peers) { peer.socket.disconnect(); }
	}
}

function guestCookie(cookies: { name: string; value: string }[]): string {
	return cookies.filter(cookie => cookie.name === "takahuone-guest").map(cookie => `${cookie.name}=${cookie.value}`).join("");
}

async function recordSampleHistory(context: BrowserContext, baseURL: string): Promise<void> {
	const store = new Store(process.env.TAKAHUONE_E2E_DB!);
	try {
		const now = Date.now();
		const session = (await context.cookies(baseURL)).find(cookie => cookie.name === "takahuone-session");
		const accountId = store.accounts.session(session?.value, now);
		expect(accountId).toBeTruthy();
		const samples = [
			["viela", "win", ["Aino", "Mira", "Joonas"]],
			["viela", "loss", ["Mira", "Joonas"]],
			["roachlike", "win", ["Aino", "Mira"]],
			["roachlike", "loss", ["Mira", "Joonas", "Aino"]],
			["kaamoskuume", "shared-win", ["Joonas", "Vaskooli-Veke"]]
		] as const;
		store.history.record(samples.map(function ([gameId, outcome, names], index) {
			return {
				owner: { accountId },
				result: {
					matchId: randomUUID(), gameId, outcome, endedAt: now - (index + 1) * 86_400_000,
					opponents: names.map(name => ({ name, computer: name === "Vaskooli-Veke" }))
				}
			};
		}));
	}
	finally { store.close(); }
}

test("collects a finished guest match on return, imports it and restores results and defaults on another device", async function ({ page, browser, baseURL, request }, testInfo) {
	const desktop = page.context();
	const subject = randomUUID();
	const roomGuest = await browser.newContext();
	const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
	try {
		await page.goto("/");
		await expect(page.getByRole("link", { name: "Oma profiili" })).toBeVisible();
		const guest = guestCookie(await desktop.cookies());
		await page.goto("about:blank");
		await roomGuest.request.get(`${baseURL}/api/account`);
		const companion = guestCookie(await roomGuest.cookies());
		const response = await request.post("/api/rooms", { data: { gameId: "viela" } });
		const { id } = await response.json() as { id: string };
		await finishGame(baseURL!, id, { name: "Aino", cookie: guest }, { name: "Pekka", cookie: companion });

		await stubGoogle(page, baseURL!, subject);
		await page.goto("/profiili");
		await expect(page.getByRole("heading", { name: "Tämän selaimen pelihistoria" })).toBeVisible();
		await expect(page.getByText("Keskeytynyt")).toBeVisible();
		await expect(page.getByText("Pekka")).toBeVisible();
		await page.getByRole("button", { name: "Kirjaudu Googlella" }).click();
		await page.getByRole("button", { name: "Tuo pelit tililleni" }).click();
		await expect(page.getByRole("heading", { name: "Pelihistoria", exact: true })).toBeVisible();
		await expect(page.getByRole("button", { name: "Tuo pelit tililleni" })).toHaveCount(0);

		const portrait = readFileSync(new URL("../../../../games/viela/public/coasters/portraits/sandels.jpg", import.meta.url));
		await page.getByLabel("Valitse kuva").setInputFiles({ name: "coaster.jpg", mimeType: "image/jpeg", buffer: portrait });
		// The picture can be moved and zoomed inside the round coaster before it is saved.
		const frame = page.getByRole("group", { name: /^Kuvan paikka lasinalusessa/ });
		await expect(frame).toBeVisible();
		const picture = frame.locator("img");
		await page.getByRole("slider", { name: "Zoomaus" }).fill("2");
		const zoomed = await picture.evaluate(image => image.style.width);
		expect(zoomed).not.toBe("100%");
		const box = (await frame.boundingBox())!;
		const before = await picture.evaluate(image => image.style.top);
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 40, { steps: 4 });
		await page.mouse.up();
		expect(await picture.evaluate(image => image.style.top)).not.toBe(before);
		await frame.focus();
		await page.keyboard.press("ArrowLeft");
		const placed = await picture.getAttribute("style");
		const saveImage = page.getByRole("button", { name: "Tallenna kuva" });
		await saveImage.click();
		await expect(page.getByRole("status")).toContainText("Kuva tallennettu");
		await expect(page.getByRole("status")).toBeInViewport();
		const savedCoaster = page.getByAltText("Oman lasinalusen esikatselu");
		await expect(savedCoaster).toBeVisible();
		// The saved coaster can be placed again from where it was left.
		const firstArtwork = await savedCoaster.getAttribute("src");
		await page.getByRole("button", { name: "Muokkaa rajausta" }).click();
		await expect(picture).toHaveAttribute("style", placed!);
		await expect(saveImage).toBeDisabled();
		await page.getByRole("button", { name: "Peruuta" }).click();
		await expect(frame).toHaveCount(0);
		await page.getByRole("button", { name: "Muokkaa rajausta" }).click();
		await page.getByRole("slider", { name: "Zoomaus" }).fill("3");
		await saveImage.click();
		await expect(frame).toHaveCount(0);
		await expect(savedCoaster).not.toHaveAttribute("src", firstArtwork!);
		// A saved coaster becomes the default look at once.
		await expect(page.getByRole("group", { name: "Oletushahmo" }).getByRole("button", { name: "Oma lasinalunen", exact: true })).toHaveAttribute("aria-pressed", "true");
		// There is something to save only once a default has changed.
		const saveDefaults = page.getByRole("button", { name: "Tallenna oletukset" });
		await expect(saveDefaults).toBeDisabled();
		await page.getByLabel("Oletusnimi").fill("Aino Profiili");
		await expect(saveDefaults).toBeEnabled();
		const choice = page.getByRole("group", { name: "Oletushahmo" });
		await expect(choice.getByRole("button", { name: "Pöydän valitsema" })).toHaveText("(?)");
		await expect(choice.getByRole("button", { name: "Hahmo 1", exact: true }).locator("img")).toBeVisible();
		const custom = choice.getByRole("button", { name: "Oma lasinalunen", exact: true });
		await custom.click();
		await expect(custom).toHaveAttribute("aria-pressed", "true");
		await saveDefaults.click();
		await expect(page.getByRole("status")).toHaveText("Oletukset tallennettu.");
		await expect(page.getByRole("status")).toBeInViewport();
		await expect(saveDefaults).toBeDisabled();

		await recordSampleHistory(desktop, baseURL!);
		await page.reload();
		const tallies = page.getByRole("table", { name: "Voitot ja tappiot peleittäin" });
		await expect(tallies.getByRole("row", { name: "Vielä yhdet 1 1" })).toBeVisible();
		await expect(tallies.getByRole("row", { name: "Örkkipokka 1 1" })).toBeVisible();
		await expect(tallies.getByRole("row", { name: "Kaamoskuume 1 0" })).toBeVisible();
		const device = await phone.newPage();
		await installSession(phone, baseURL!, subject);
		await device.goto("/profiili");
		await expect(device.getByLabel("Oletusnimi")).toHaveValue("Aino Profiili");
		await expect(device.getByText("Pekka")).toBeVisible();
		await expect(device.getByRole("group", { name: "Oletushahmo" }).getByRole("button", { name: "Oma lasinalunen" })).toHaveAttribute("aria-pressed", "true");
		const desktopShot = testInfo.outputPath("profile-desktop.png");
		const mobileShot = testInfo.outputPath("profile-phone.png");
		await page.screenshot({ path: desktopShot, fullPage: true, animations: "disabled" });
		await device.screenshot({ path: mobileShot, fullPage: true, animations: "disabled" });
		await testInfo.attach("Profile desktop", { path: desktopShot, contentType: "image/png" });
		await testInfo.attach("Profile phone", { path: mobileShot, contentType: "image/png" });

		const second = await request.post("/api/rooms", { data: { gameId: "roachlike" } });
		const nextId = (await second.json() as { id: string }).id;
		const accountCookie = (await desktop.cookies()).map(cookie => `${cookie.name}=${cookie.value}`).join("; ");
		await finishGame(baseURL!, nextId, { name: "Aino Profiili", cookie: accountCookie }, { name: "Veera", cookie: companion });
		await device.reload();
		await expect(device.getByText("Veera")).toBeVisible();
		await device.getByRole("link", { name: "Etusivu" }).click();
		await expect(device.getByRole("textbox", { name: "Millä nimellä pelaat?" })).toHaveValue("Aino Profiili");

		await device.goto("/profiili");
		await device.getByRole("button", { name: "Kirjaudu ulos" }).click();
		await expect(device.getByRole("heading", { name: "Tämän selaimen pelihistoria" })).toBeVisible();
		const profile = (await desktop.request.get("/api/account")).json() as Promise<{ profile: PlayerProfile }>;
		expect((await profile).profile.look).toBe("custom");
		expect((await phone.request.get(`${baseURL}/api/account/history`)).status()).toBe(401);
	}
	finally { await phone.close(); await roomGuest.close(); }
});

test("uses profile artwork across games and keeps existing room choices when the host switches back", async function ({ page, browser, baseURL, request }) {
	const context = page.context();
	await installSession(context, baseURL!, randomUUID());
	const image = await sharp({ create: { width: 257, height: 257, channels: 3, background: "#9b513e" } }).png().toBuffer();
	const uploaded = await context.request.put("/api/account/coaster", { headers, data: { image: image.toString("base64") } });
	const artwork = (await uploaded.json() as { profile: PlayerProfile }).profile.coasterId!;
	expect(artwork).toBeTruthy();
	expect((await context.request.put("/api/account/profile", { headers, data: { name: "Profiilipelaaja", look: "custom" } })).ok()).toBe(true);
	const response = await request.post("/api/rooms", { data: { gameId: "viela" } });
	const { id } = await response.json() as { id: string };
	await page.goto(`/r/${id}`);
	await expect(page.getByRole("textbox")).toHaveValue("Profiilipelaaja");
	await page.getByRole("button", { name: /^Liity/ }).click();
	const custom = page.locator(`.lobby-player img[src="/api/coasters/${artwork}"]`);
	await expect(custom).toBeVisible();

	const other = await browser.newContext();
	try {
		await installSession(other, baseURL!, randomUUID());
		expect((await other.request.put(`${baseURL}/api/account/profile`, { headers, data: { name: "Toinen pelaaja", look: "olot" } })).ok()).toBe(true);
		const guest = await other.newPage();
		await page.getByRole("button", { name: "Hahmo 20", exact: true }).click();
		await expect(custom).toHaveCount(0);
		// The own coaster stays among the choices, so it can be picked again at the table.
		const ownChoice = page.getByRole("button", { name: "Oma lasinalunen", exact: true });
		await ownChoice.click();
		await expect(custom).toBeVisible();
		await expect(ownChoice).toHaveAttribute("aria-pressed", "true");
		await page.getByRole("button", { name: "Hahmo 20", exact: true }).click();
		await expect(custom).toHaveCount(0);
		await guest.goto(`${baseURL}/r/${id}`);
		await guest.getByRole("button", { name: /^Liity/ }).click();
		const portraits = page.locator(".lobby-player [data-gentleman]");
		await expect(portraits).toHaveCount(2);
		expect(await portraits.nth(0).getAttribute("data-gentleman")).toBe("olot");
		expect(await portraits.nth(1).getAttribute("data-gentleman")).not.toBe("olot");

		for (const game of ["Örkkipokka", "Kaamoskuume", "Vielä yhdet"]) {
			await page.getByRole("button", { name: "Vaihda peliä", exact: true }).click();
			await page.getByRole("dialog").getByRole("button", { name: new RegExp(`^${game}`) }).click();
			if (game === "Vielä yhdet") { await expect(portraits.nth(0)).toHaveAttribute("data-gentleman", "olot"); }
			else {
				await expect(custom).toBeVisible();
				const artworkTrait = game === "Örkkipokka" ? "data-portrait" : "data-character";
				await expect(page.locator(".lobby-player").filter({ hasText: "Toinen pelaaja" }).locator(`[${artworkTrait}="olot"]`)).toBeVisible();
			}
		}
		await page.reload();
		await expect(portraits.nth(0)).toHaveAttribute("data-gentleman", "olot");
	}
	finally { await other.close(); }
});

test("a coaster made during a visit from the lobby can be used at the same table", async function ({ page, baseURL, request }) {
	await installSession(page.context(), baseURL!, randomUUID());
	expect((await page.context().request.put("/api/account/profile", { headers, data: { name: "Lasse", look: "olot" } })).ok()).toBe(true);
	const response = await request.post("/api/rooms", { data: { gameId: "kaamoskuume" } });
	const { id } = await response.json() as { id: string };
	await page.goto(`/r/${id}`);
	await page.getByRole("button", { name: "Astu kämppään" }).click();
	await expect(page.locator(".lobby-player")).toContainText(["Lasse (sinä)"]);
	const own = page.getByRole("button", { name: "Oma lasinalunen", exact: true });
	await expect(own).toHaveCount(0);

	await page.getByRole("link", { name: "Oma profiili" }).click();
	// What the player can change comes before what has been played.
	await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Nimi ja hahmo", "Oma lasinalunen", "Pelihistoria", "Pelitili"]);
	const buffer = await sharp({ create: { width: 300, height: 300, channels: 3, background: "#3b6e9b" } }).png().toBuffer();
	await page.getByLabel("Valitse kuva").setInputFiles({ name: "oma.png", mimeType: "image/png", buffer });
	await page.getByRole("button", { name: "Tallenna kuva" }).click();
	await expect(page.getByRole("status")).toContainText("Kuva tallennettu");
	await page.getByRole("link", { name: "Takaisin pöytään" }).click();
	await expect(page.locator(".lobby-player")).toHaveCount(1);
	await own.click();
	const coaster = page.locator('.lobby-player img[src^="/api/coasters/"]');
	await expect(coaster).toBeVisible();

	await page.goto("/");
	const profile = page.getByRole("link", { name: "Oma profiili: Lasse" });
	await expect(profile).toHaveText("Lasse");
	await expect(profile.locator('img[src^="/api/coasters/"]')).toBeVisible();
});

test("clears only confirmed guest receipts from the browser", async function ({ page, baseURL }) {
	await page.goto("/");
	const context = page.context();
	await installSession(context, baseURL!, randomUUID());
	const store = new Store(process.env.TAKAHUONE_E2E_DB!);
	try {
		const cookie = (await context.cookies()).find(value => value.name === "takahuone-guest")!;
		store.history.record([{
			owner: { guestId: createHash("sha256").update(cookie.value).digest("hex") },
			result: { matchId: randomUUID(), gameId: "viela", endedAt: Date.now(), outcome: "win", opponents: [] }
		}]);
	}
	finally { store.close(); }
	const invalidId = randomUUID();
	await page.evaluate(function (id) {
		localStorage.setItem("takahuone:guest-history", JSON.stringify([{
			id, receipt: "invalid", result: { matchId: id, gameId: "roachlike", endedAt: Date.now(), outcome: "loss", opponents: [] }
		}]));
	}, invalidId);
	await page.goto("/profiili");
	await expect(page.getByText("Tästä selaimesta löytyi 2 peliä.", { exact: false })).toBeVisible();
	await page.getByRole("button", { name: "Tuo pelit tililleni" }).click();
	await expect(page.getByRole("status")).toHaveText("Tuotuja pelejä: 1.");
	await expect(page.getByRole("alert")).toContainText("Kaikkia pelejä ei voitu tuoda.");
	await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem("takahuone:guest-history") ?? "[]") as { id: string }[]).map(entry => entry.id))).toEqual([invalidId]);
	await page.getByRole("button", { name: "Kirjaudu ulos" }).click();
	await expect(page.getByRole("heading", { name: "Tämän selaimen pelihistoria" })).toBeVisible();
	await installSession(context, baseURL!, randomUUID());
	await page.reload();
	await expect(page.getByText("Tästä selaimesta löytyi 1 peliä.", { exact: false })).toBeVisible();
	await expect(page.getByRole("region", { name: "Pelihistoria", exact: true })).toContainText("Ei vielä päättyneitä pelejä.");
	await page.getByRole("button", { name: "Poista tili", exact: true }).click();
	await page.getByRole("button", { name: "Poista tili pysyvästi", exact: true }).click();
	await expect(page.getByRole("status")).toHaveText("Tilisi on poistettu.");
});
