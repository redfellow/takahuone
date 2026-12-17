import { z } from "zod";
import { personalResultSchema, type AccountState, type GuestResult } from "@takahuone/kit/protocol";
import { FI } from "./strings.fi";

export async function accountRequest<T>(path = "", method = "GET", data?: unknown): Promise<T> {
	const reply = await fetch(`/api/account${path}`, {
		method,
		headers: { "x-takahuone": "account", ...(data === undefined ? {} : { "content-type": "application/json" }) },
		body: data === undefined ? undefined : JSON.stringify(data)
	});
	if (!reply.ok) {
		const problem = await reply.json().catch(() => undefined) as { error?: string } | undefined;
		throw new Error(problem?.error || FI.error.connection);
	}
	return (reply.status === 204 ? undefined : await reply.json()) as T;
}

let initial: Promise<AccountState> | undefined;
export function initialAccount(): Promise<AccountState> {
	initial ??= accountRequest<AccountState>().catch(() => ({ profile: null, clientId: null }));
	return initial;
}

const STORAGE_KEY = "takahuone:guest-history";
const guestEntry = z.object({ id: z.uuid(), receipt: z.string(), result: personalResultSchema });

export function guestHistory(): GuestResult[] {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
		if (!Array.isArray(parsed)) { return []; }
		return parsed.flatMap(function (entry: unknown) {
			const valid = guestEntry.safeParse(entry);
			return valid.success ? [valid.data] : [];
		});
	}
	catch { return []; }
}

const importedReceipts = new Set<string>();
let collection: Promise<GuestResult[]> | undefined;
export function collectGuestHistory(): Promise<GuestResult[]> {
	collection ??= collect().finally(function () { collection = undefined; });
	return collection;
}
async function collect(): Promise<GuestResult[]> {
	const { results } = await accountRequest<{ results: GuestResult[] }>("/guest-results");
	const index = new Map(guestHistory().map(entry => [entry.id, entry]));
	for (const entry of results) { if (!importedReceipts.has(entry.id)) { index.set(entry.id, entry); } }
	const entries = [...index.values()];
	if (results.length) { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }
	return entries;
}

export async function importGuestHistory(entries: readonly GuestResult[]): Promise<{ confirmed: number; remaining: GuestResult[] }> {
	// Keep batches bounded by both result count and request size.
	const confirmed = new Set<string>();
	for (let offset = 0; offset < entries.length; offset += 3) {
		const batch = entries.slice(offset, offset + 3);
		const response = await accountRequest<{ confirmed: string[] }>("/history/import", "POST", { receipts: batch.map(entry => entry.receipt) });
		for (const id of response.confirmed) { confirmed.add(id); importedReceipts.add(id); }
		if (response.confirmed.length) {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(guestHistory().filter(entry => !confirmed.has(entry.id))));
		}
	}
	return { confirmed: confirmed.size, remaining: guestHistory() };
}

interface GoogleIdentity {
	initialize: (options: { client_id: string; nonce: string; callback: (response: { credential: string }) => void; use_fedcm_for_button: boolean }) => void;
	renderButton: (container: HTMLElement, options: { theme: "outline"; size: "large"; locale: "fi" }) => void;
}

let script: Promise<GoogleIdentity> | undefined;
export function googleIdentity(): Promise<GoogleIdentity> {
	script ??= new Promise<GoogleIdentity>(function (resolve, reject) {
		const node = document.createElement("script");
		node.src = "https://accounts.google.com/gsi/client?hl=fi";
		node.async = true;
		node.onload = function () {
			const identity = (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts.id;
			if (identity) { resolve(identity); }
			else { reject(new Error(FI.profile.googleFailed)); }
		};
		node.onerror = function () { node.remove(); reject(new Error(FI.profile.googleFailed)); };
		document.head.append(node);
	}).catch(function (error: unknown) { script = undefined; throw error; });
	return script;
}
