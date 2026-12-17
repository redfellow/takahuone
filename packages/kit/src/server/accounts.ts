import { parseCookie, stringifySetCookie } from "cookie";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import type { AccountState } from "../protocol";
import { randomToken, tokenDigest, type AccountStore } from "./account-store";

interface GoogleClaims { sub: string; nonce?: string }
export interface AccountOptions {
	googleClientId?: string;
	/** Injected by server tests. Production uses Google's signed ID token verification. */
	verifyGoogle?: (credential: string, audience: string) => Promise<GoogleClaims | undefined>;
}

const SESSION_AGE = 30 * 24 * 60 * 60;
const GUEST_AGE = 400 * 24 * 60 * 60;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const googleBody = z.object({ credential: z.string().min(1).max(8192) });

function readToken(header: string | undefined, name: string): string | undefined {
	const value = parseCookie(header ?? "")[name];
	return value && tokenPattern.test(value) ? value : undefined;
}

export function sameOrigin(request: { headers: { origin?: string; host?: string; "sec-fetch-site"?: string } }): boolean {
	if (request.headers["sec-fetch-site"] && request.headers["sec-fetch-site"] !== "same-origin") { return false; }
	if (!request.headers.origin) { return true; }
	try { return new URL(request.headers.origin).host === request.headers.host; }
	catch { return false; }
}

export function accountRoutes(app: FastifyInstance, store: AccountStore, now: () => number, options: AccountOptions = {}): {
	session: (header: string | undefined) => string | undefined;
	guest: (header: string | undefined) => string | undefined;
	restrict: (request: FastifyRequest, reply: FastifyReply) => boolean;
} {
	const googleClientId = options.googleClientId || null;
	const secure = process.env.NODE_ENV === "production";
	const sessionName = secure ? "__Host-takahuone-session" : "takahuone-session";
	const guestName = secure ? "__Host-takahuone-guest" : "takahuone-guest";
	const verifier = new OAuth2Client();
	function setCookie(reply: FastifyReply, name: string, value: string, maxAge: number): void {
		reply.header("set-cookie", stringifySetCookie({ name, value, maxAge, secure, httpOnly: true, sameSite: "strict", path: "/" }));
	}
	function session(header: string | undefined): string | undefined { return store.session(readToken(header, sessionName), now()); }
	function guest(header: string | undefined): string | undefined {
		const token = readToken(header, guestName);
		return token ? tokenDigest(token) : undefined;
	}
	function ensureGuest(request: FastifyRequest, reply: FastifyReply): string {
		const existing = guest(request.headers.cookie);
		if (existing) { return existing; }
		const token = randomToken();
		setCookie(reply, guestName, token, GUEST_AGE);
		return tokenDigest(token);
	}
	function restrict(request: FastifyRequest, reply: FastifyReply): boolean {
		reply.header("cache-control", "no-store");
		if (sameOrigin(request) && request.headers["x-takahuone"] === "account") { return true; }
		void reply.code(403).send({ error: "Pyyntö ei ole sallittu." });
		return false;
	}
	app.get("/api/account", function (request, reply): AccountState {
		reply.header("cache-control", "no-store");
		if (sameOrigin(request)) { ensureGuest(request, reply); }
		const id = session(request.headers.cookie);
		return { clientId: googleClientId, profile: id ? store.profile(id) : null };
	});
	app.post("/api/account/challenge", function (request, reply) {
		if (!restrict(request, reply)) { return; }
		if (!googleClientId) { return reply.code(404).send(); }
		const nonce = randomToken();
		store.challenge(nonce, ensureGuest(request, reply), now());
		return { nonce };
	});
	app.post("/api/account/google", async function (request, reply) {
		if (!restrict(request, reply)) { return; }
		if (!googleClientId) { return reply.code(404).send(); }
		const body = googleBody.safeParse(request.body);
		const browser = guest(request.headers.cookie);
		const failed = { error: "Kirjautuminen epäonnistui. Yritä uudelleen." };
		if (!body.success || !browser) { return reply.code(401).send(failed); }
		let claims: GoogleClaims | undefined;
		try {
			claims = options.verifyGoogle
				? await options.verifyGoogle(body.data.credential, googleClientId)
				: (await verifier.verifyIdToken({ idToken: body.data.credential, audience: googleClientId })).getPayload();
		}
		catch { return reply.code(401).send(failed); }
		if (!claims?.sub || !claims.nonce || !tokenPattern.test(claims.nonce)) { return reply.code(401).send(failed); }
		const timestamp = now();
		const token = store.signIn(claims.sub, claims.nonce, browser, readToken(request.headers.cookie, sessionName), timestamp, timestamp + SESSION_AGE * 1000);
		if (!token) { return reply.code(401).send(failed); }
		setCookie(reply, sessionName, token, SESSION_AGE);
		return { profile: store.profile(store.session(token, timestamp)!) };
	});
	app.post("/api/account/sign-out", function (request, reply) {
		if (!restrict(request, reply)) { return; }
		const token = readToken(request.headers.cookie, sessionName);
		if (token) { store.signOut(token); }
		setCookie(reply, sessionName, "", 0);
		return reply.code(204).send();
	});
	app.delete("/api/account", function (request, reply) {
		if (!restrict(request, reply)) { return; }
		const id = session(request.headers.cookie);
		if (!id) { return reply.code(401).send(); }
		store.delete(id);
		setCookie(reply, sessionName, "", 0);
		return reply.code(204).send();
	});
	return { session, guest, restrict };
}
