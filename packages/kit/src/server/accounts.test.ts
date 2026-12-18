import Database from "better-sqlite3";
import sharp from "sharp";
import Fastify, { type FastifyInstance, type LightMyRequestResponse } from "fastify";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { accountRoutes } from "./accounts";
import { historyRoutes } from "./history";
import { profileRoutes } from "./profile";
import { AccountStore, tokenDigest } from "./account-store";
import type { CoasterOriginal, GuestResult } from "../protocol";
import { Store } from "./store";

const clients: { app: FastifyInstance; store: Store }[] = [];
const headers = { "x-takahuone": "account" };

function server(path = ":memory:", now = Date.now): { app: FastifyInstance; store: Store } {
	const app = Fastify();
	const store = new Store(path);
	const access = accountRoutes(app, store.accounts, now, {
		googleClientId: "test-client",
		verifyGoogle: async function (credential, audience) {
			expect(audience).toBe("test-client");
			if (credential === "bad") { return undefined; }
			return { sub: "stable-google-id", nonce: credential, email: "discard@example.test" };
		}
	});
	historyRoutes(app, store.history, access, now);
	profileRoutes(app, store.accounts, access);
	const client = { app, store };
	clients.push(client);
	return client;
}

function cookie(result: { headers: Record<string, unknown> }): string { return String(result.headers["set-cookie"]).split(";")[0]!; }

async function challenge(app: FastifyInstance, browser: string): Promise<string> {
	const result = await app.inject({ method: "POST", url: "/api/account/challenge", headers: { ...headers, cookie: browser } });
	return result.json<{ nonce: string }>().nonce;
}

async function google(app: FastifyInstance, browser: string, credential: string): Promise<LightMyRequestResponse> {
	return app.inject({ method: "POST", url: "/api/account/google", headers: { ...headers, cookie: browser }, payload: { credential } });
}

afterEach(async function () {
	for (const { app, store } of clients.splice(0)) { await app.close(); store.close(); }
});

it("requires a fresh Google nonce tied to the same guest browser", async function () {
	const { app } = server();
	const browser = cookie(await app.inject("/api/account"));
	const another = cookie(await app.inject("/api/account"));
	const nonce = await challenge(app, browser);
	expect((await google(app, browser, "bad")).statusCode).toBe(401);
	expect((await google(app, another, nonce)).statusCode).toBe(401);
	expect((await google(app, browser, nonce)).statusCode).toBe(200);
	expect((await google(app, browser, nonce)).statusCode).toBe(401);
	expect((await app.inject({ method: "DELETE", url: "/api/account", headers: { ...headers, "sec-fetch-site": "cross-site" } })).statusCode).toBe(403);
});

it("migrates existing rooms and keeps one account, then revokes all sessions when deleted", async function () {
	const directory = mkdtempSync(join(tmpdir(), "takahuone-accounts-"));
	const path = join(directory, "rooms.sqlite");
	const old = new Database(path);
	old.exec("CREATE TABLE rooms (id TEXT PRIMARY KEY, state TEXT NOT NULL); INSERT INTO rooms VALUES ('room', 'legacy'); PRAGMA user_version=1;");
	old.close();
	const { app, store } = server(path);
	try {
		expect(store.all()).toEqual(["legacy"]);
		const first = cookie(await app.inject("/api/account"));
		const second = cookie(await app.inject("/api/account"));
		const session1 = cookie(await google(app, first, await challenge(app, first)));
		const session2 = cookie(await google(app, second, await challenge(app, second)));
		const id = store.accounts.session(session1.split("=")[1], Date.now());
		expect(id).toBeTruthy();
		expect(store.accounts.session(session2.split("=")[1], Date.now())).toBe(id);
		expect(store.accounts.profile(id!)).toEqual({ name: "", look: "", coasterId: null, croppable: false });
		await app.inject({ method: "POST", url: "/api/account/sign-out", headers: { ...headers, cookie: session1 } });
		expect(store.accounts.session(session1.split("=")[1], Date.now())).toBeUndefined();
		await app.inject({ method: "DELETE", url: "/api/account", headers: { ...headers, cookie: session2 } });
		expect(store.accounts.session(session2.split("=")[1], Date.now())).toBeUndefined();
		expect(store.accounts.profile(id!)).toBeNull();
		const fresh = cookie(await google(app, first, await challenge(app, first)));
		expect(store.accounts.session(fresh.split("=")[1], Date.now())).not.toBe(id);
	}
	finally {
		clients.pop();
		await app.close();
		store.close();
		rmSync(directory, { recursive: true, force: true });
	}
});

it("collects a result for one hour and imports the verified receipt after delivery expires", async function () {
	let time = Date.now();
	const { app, store } = server(":memory:", () => time);
	const browser = cookie(await app.inject("/api/account"));
	const another = cookie(await app.inject("/api/account"));
	store.history.record([{
		owner: { guestId: tokenDigest(browser.split("=")[1]!) },
		result: { matchId: "match-1", gameId: "roachlike", endedAt: time, outcome: "win", opponents: [] }
	}]);
	const guestUrl = "/api/account/guest-results";
	time += 3_599_999;
	const collected = (await app.inject({ url: guestUrl, headers: { cookie: browser } })).json<{ results: GuestResult[] }>().results[0]!;
	expect(collected.result.outcome).toBe("win");
	time++;
	store.history.prune(time);
	expect((await app.inject({ url: guestUrl, headers: { cookie: browser } })).json()).toEqual({ results: [] });

	const session = cookie(await google(app, browser, await challenge(app, browser)));
	const importUrl = "/api/account/history/import";
	async function submit(browserCookie: string, sessionCookie: string, receipt: string): Promise<unknown> {
		const result = await app.inject({ method: "POST", url: importUrl, headers: { ...headers, cookie: `${browserCookie}; ${sessionCookie}` }, payload: { receipts: [receipt] } });
		return result.json();
	}
	expect(await submit(another, session, collected.receipt)).toEqual({ confirmed: [] });
	expect(await submit(browser, session, `a${collected.receipt}`)).toEqual({ confirmed: [] });
	expect(await submit(browser, session, collected.receipt)).toEqual({ confirmed: [collected.id] });
	expect(await submit(browser, session, collected.receipt)).toEqual({ confirmed: [collected.id] });
	const otherNonce = "different-account";
	store.accounts.challenge(otherNonce, "other-guest", time);
	const otherToken = store.accounts.signIn("other-subject", otherNonce, "other-guest", undefined, time, time + 60_000)!;
	expect(await submit(browser, `takahuone-session=${otherToken}`, collected.receipt)).toEqual({ confirmed: [] });
	const history = await app.inject({ url: "/api/account/history", headers: { cookie: session } });
	expect(history.json()).toEqual({ results: [collected.result], tallies: [{ gameId: "roachlike", wins: 1, losses: 0 }] });
	expect((await app.inject("/api/account/history")).statusCode).toBe(401);
});

it("persists preferences and only serves the current processed image from an authenticated upload", async function () {
	const { app } = server();
	const browser = cookie(await app.inject("/api/account"));
	const session = cookie(await google(app, browser, await challenge(app, browser)));
	const cookieHeader = { ...headers, cookie: session };
	const url = "/api/account/coaster";
	const png = await sharp({ create: { width: 257, height: 257, channels: 3, background: "#663333" } }).png().toBuffer();
	const payload = { image: png.toString("base64") };
	expect((await app.inject({ method: "PUT", url, headers, payload })).statusCode).toBe(401);
	const invalid = await app.inject({ method: "PUT", url, headers: cookieHeader, payload: { image: "PHN2Zy8+" } });
	expect(invalid.statusCode).toBe(400);
	const oversized = await app.inject({ method: "PUT", url, headers: cookieHeader, payload: { image: Buffer.concat([png, Buffer.alloc(512_000 - png.length)]).toString("base64") } });
	expect(oversized.statusCode).toBe(400);
	for (const [width, height] of [[256, 257], [257, 256]] as const) {
		const small = await sharp({ create: { width, height, channels: 3, background: "#663333" } }).png().toBuffer();
		const result = await app.inject({ method: "PUT", url, headers: cookieHeader, payload: { image: small.toString("base64") } });
		expect(result.statusCode).toBe(400);
	}
	const justUnderLimit = Buffer.concat([png, Buffer.alloc(511_999 - png.length)]).toString("base64");
	const first = await app.inject({ method: "PUT", url, headers: cookieHeader, payload: { image: justUnderLimit } });
	const coasterId = first.json<{ profile: { coasterId: string } }>().profile.coasterId;
	// A new coaster becomes the default look.
	expect(first.json<{ profile: { look: string } }>().profile.look).toBe("custom");
	const image = await app.inject(`/api/coasters/${coasterId}`);
	expect(image.headers["content-type"]).toBe("image/webp");
	expect(await sharp(image.rawPayload).metadata()).toMatchObject({ format: "webp", width: 256, height: 256 });
	const preferences = await app.inject({
		method: "PUT", url: "/api/account/profile", headers: cookieHeader,
		payload: { name: "  Aino  ", look: "olot" }
	});
	expect(preferences.json()).toEqual({ profile: { name: "Aino", look: "olot", coasterId, croppable: false } });
	expect((await app.inject({ method: "PUT", url: "/api/account/profile", headers: cookieHeader, payload: { name: "Aino", look: "invalid" } })).statusCode).toBe(400);

	const replacement = await app.inject({ method: "PUT", url, headers: cookieHeader, payload });
	const replacementId = replacement.json<{ profile: { coasterId: string } }>().profile.coasterId;
	expect(replacementId).not.toBe(coasterId);
	expect(replacement.json<{ profile: { look: string } }>().profile.look).toBe("custom");
	expect((await app.inject(`/api/coasters/${coasterId}`)).statusCode).toBe(404);
	expect((await app.inject({ method: "DELETE", url, headers })).statusCode).toBe(401);
	// Removing the coaster that was the default look leaves the look to the table.
	expect((await app.inject({ method: "DELETE", url, headers: cookieHeader })).json()).toEqual({ profile: { name: "Aino", look: "", coasterId: null, croppable: false } });
	expect((await app.inject(`/api/coasters/${replacementId}`)).statusCode).toBe(404);
});

it("keeps the whole picture and its crop for the owner only, until the coaster is replaced or removed", async function () {
	const { app } = server();
	const browser = cookie(await app.inject("/api/account"));
	const owner = { ...headers, cookie: cookie(await google(app, browser, await challenge(app, browser))) };
	const url = "/api/account/coaster";
	const square = (await sharp({ create: { width: 512, height: 512, channels: 3, background: "#663333" } }).png().toBuffer()).toString("base64");
	const whole = await sharp({ create: { width: 600, height: 400, channels: 3, background: "#336633" } }).withExif({ IFD0: { Copyright: "Aino" } }).jpeg().toBuffer();
	const crop = { zoom: 2, x: 0.25, y: -0.1 };
	expect((await sharp(whole).metadata()).exif).toBeDefined();

	const saved = await app.inject({ method: "PUT", url, headers: owner, payload: { image: square, original: { image: whole.toString("base64"), crop } } });
	expect(saved.json()).toMatchObject({ profile: { look: "custom", croppable: true } });
	expect((await app.inject({ url, headers })).statusCode).toBe(401);
	expect((await app.inject({ url, headers: { cookie: owner.cookie } })).statusCode).toBe(403);
	const first = (await app.inject({ url, headers: owner })).json<CoasterOriginal>();
	expect(first.crop).toEqual(crop);
	const kept = await sharp(Buffer.from(first.image, "base64")).metadata();
	expect(kept).toMatchObject({ format: "webp", width: 600, height: 400 });
	expect(kept.exif).toBeUndefined();

	// Cropping again stores the very same picture with the new crop.
	const moved = { zoom: 3, x: 0, y: 0 };
	await app.inject({ method: "PUT", url, headers: owner, payload: { image: square, original: { image: first.image, crop: moved } } });
	expect((await app.inject({ url, headers: owner })).json()).toEqual({ image: first.image, crop: moved });
	expect((await app.inject({ method: "PUT", url, headers: owner, payload: { image: square, original: { image: first.image, crop: { zoom: 0, x: 0, y: 0 } } } })).statusCode).toBe(400);
	expect((await app.inject({ method: "PUT", url, headers: owner, payload: { image: square, original: { image: "PHN2Zy8+", crop } } })).statusCode).toBe(400);

	// A picture so detailed that it would grow past the limit is kept at a lower quality instead.
	const noise = Buffer.from(Array.from({ length: 1024 * 1024 * 3 }, (_, index) => 128 + 80 * Math.sin(index * index * 0.37)));
	const detailed = await sharp(noise, { raw: { width: 1024, height: 1024, channels: 3 } }).webp({ quality: 55 }).toBuffer();
	expect(detailed.length).toBeLessThan(512_000);
	expect((await sharp(detailed).webp({ quality: 85 }).toBuffer()).length).toBeGreaterThanOrEqual(512_000);
	expect((await app.inject({ method: "PUT", url, headers: owner, payload: { image: square, original: { image: detailed.toString("base64"), crop } } })).json()).toMatchObject({ profile: { croppable: true } });

	// A coaster saved without its picture does not keep the previous one's.
	expect((await app.inject({ method: "PUT", url, headers: owner, payload: { image: square } })).json()).toMatchObject({ profile: { croppable: false } });
	expect((await app.inject({ url, headers: owner })).statusCode).toBe(404);
	await app.inject({ method: "PUT", url, headers: owner, payload: { image: square, original: { image: first.image, crop } } });
	expect((await app.inject({ method: "DELETE", url, headers: owner })).json()).toMatchObject({ profile: { coasterId: null, croppable: false } });
	expect((await app.inject({ url, headers: owner })).statusCode).toBe(404);
});

it("adds room for the whole picture to a database from before it was kept", function () {
	const database = new Database(":memory:");
	try {
		database.exec("CREATE TABLE accounts (id TEXT PRIMARY KEY, google_subject TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', looks TEXT NOT NULL DEFAULT '{}', coaster_id TEXT UNIQUE, coaster BLOB)");
		database.prepare("INSERT INTO accounts VALUES ('account', 'subject', 'Aino', '\"custom\"', 'coaster', x'00')").run();
		const store = new AccountStore(database);
		expect(store.profile("account")).toEqual({ name: "Aino", look: "custom", coasterId: "coaster", croppable: false });
		expect(store.coaster("coaster")).toEqual(Buffer.from([0]));
		expect(new AccountStore(database).coasterOriginal("account")).toBeUndefined();
	}
	finally { database.close(); }
});

it("keeps the first valid legacy profile look until a shared default is saved", function () {
	const database = new Database(":memory:");
	try {
		const store = new AccountStore(database);
		database.prepare("INSERT INTO accounts (id, google_subject, looks) VALUES (?, ?, ?)")
			.run("account", "subject", JSON.stringify({ first: "outdated", second: "olot", third: "murre" }));
		expect(store.profile("account")?.look).toBe("olot");
		expect(store.updateProfile("account", "", "")?.look).toBe("");
		expect(store.profile("account")?.look).toBe("");
	}
	finally { database.close(); }
});

it("tallies the full account history across pages and excludes unfinished matches", async function () {
	const { app, store } = server();
	const browser = cookie(await app.inject("/api/account"));
	const session = cookie(await google(app, browser, await challenge(app, browser)));
	const accountId = store.accounts.session(session.split("=")[1], Date.now());
	const owner = { accountId };
	store.history.record(Array.from({ length: 51 }, (_, index) => ({
		owner,
		result: { matchId: `win-${index}`, gameId: "viela", endedAt: index, outcome: "win", opponents: [] }
	})));
	store.history.record([
		{ owner, result: { matchId: "shared", gameId: "kaamoskuume", endedAt: 60, outcome: "shared-win", opponents: [] } },
		{ owner, result: { matchId: "loss", gameId: "kaamoskuume", endedAt: 61, outcome: "loss", opponents: [] } },
		{ owner, result: { matchId: "unfinished", gameId: "kaamoskuume", endedAt: 62, outcome: "unfinished", opponents: [] } },
		{ owner, result: { matchId: "left", gameId: "kaamoskuume", endedAt: 63, outcome: "left", opponents: [] } }
	]);
	const response = await app.inject({ url: "/api/account/history", headers: { cookie: session } });
	const page = response.json<import("../protocol").PersonalHistoryPage>();
	expect(page.results).toHaveLength(50);
	expect(page.tallies).toEqual([{ gameId: "kaamoskuume", wins: 1, losses: 1 }, { gameId: "viela", wins: 51, losses: 0 }]);
});
