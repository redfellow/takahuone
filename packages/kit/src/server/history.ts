import { createHmac, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { personalResultSchema, type GuestResult } from "../protocol";
import type { accountRoutes } from "./accounts";
import type { HistoryStore, StoredGuestResult } from "./history-store";

const cursor = z.object({ endedAt: z.coerce.number().int().nonnegative(), matchId: z.string().min(1).max(200) });
const receiptBody = z.object({ id: z.uuid(), result: personalResultSchema });
const imports = z.object({ receipts: z.array(z.string().max(131_072)).max(25) });

function sign(key: string, guest: string, body: string): Buffer {
	return createHmac("sha256", key).update(guest).update(".").update(body).digest();
}

function receiptFor(key: string, guest: string, entry: StoredGuestResult): GuestResult {
	const body = Buffer.from(JSON.stringify(entry)).toString("base64url");
	return { ...entry, receipt: `${body}.${sign(key, guest, body).toString("base64url")}` };
}

function readReceipt(key: string, guest: string, receipt: string): StoredGuestResult | null {
	const [body, signature, extra] = receipt.split(".");
	if (!body || !signature || extra !== undefined) { return null; }
	const expected = sign(key, guest, body);
	const received = Buffer.from(signature, "base64url");
	if (expected.length !== received.length || !timingSafeEqual(expected, received)) { return null; }
	try {
		const parsed = receiptBody.safeParse(JSON.parse(Buffer.from(body, "base64url").toString("utf8")));
		return parsed.success ? parsed.data : null;
	}
	catch { return null; }
}

export function historyRoutes(app: FastifyInstance, history: HistoryStore, access: ReturnType<typeof accountRoutes>, now: () => number): void {
	app.get("/api/account/history", function (request, reply) {
		reply.header("cache-control", "no-store");
		const account = access.session(request.headers.cookie);
		if (!account) { return reply.code(401).send(); }
		const before = cursor.safeParse(request.query);
		return { results: history.list(account, before.success ? before.data : undefined), tallies: history.tallies(account) };
	});
	app.get("/api/account/guest-results", function (request, reply) {
		reply.header("cache-control", "no-store");
		const guest = access.guest(request.headers.cookie);
		return { results: guest ? history.available(guest, now()).map(entry => receiptFor(history.signingKey, guest, entry)) : [] };
	});
	app.post("/api/account/history/import", { bodyLimit: 512 * 1024 }, function (request, reply) {
		if (!access.restrict(request, reply)) { return; }
		const account = access.session(request.headers.cookie);
		const guest = access.guest(request.headers.cookie);
		if (!account || !guest) { return reply.code(401).send(); }
		const body = imports.safeParse(request.body);
		if (!body.success) { return reply.code(400).send({ error: "Pelihistoriaa ei voitu tuoda." }); }
		const valid = body.data.receipts.map(receipt => readReceipt(history.signingKey, guest, receipt)).filter(entry => entry !== null);
		return { confirmed: history.claim(account, valid) };
	});
}
