import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { GameHistoryTally, PersonalResult } from "../protocol";
import { randomToken } from "./account-store";

export type ResultOwner = { accountId?: string; guestId?: string; computer?: true };
export interface OwnedResult { owner: ResultOwner; result: PersonalResult }
export interface StoredGuestResult { id: string; result: PersonalResult }
export const GUEST_RESULT_WINDOW = 60 * 60 * 1000;

export class HistoryStore {
	public readonly signingKey: string;
	constructor(private readonly db: Database.Database) {
		db.exec(`
			CREATE TABLE IF NOT EXISTS personal_results (
				account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
				match_id TEXT NOT NULL, ended_at INTEGER NOT NULL, result TEXT NOT NULL,
				PRIMARY KEY (account_id, match_id)
			);
			CREATE INDEX IF NOT EXISTS personal_results_date ON personal_results(account_id, ended_at DESC, match_id DESC);
			CREATE TABLE IF NOT EXISTS guest_results (
				id TEXT PRIMARY KEY, guest_id TEXT NOT NULL, match_id TEXT NOT NULL,
				expires_at INTEGER NOT NULL, result TEXT NOT NULL, UNIQUE(guest_id, match_id)
			);
			CREATE INDEX IF NOT EXISTS guest_results_expiry ON guest_results(expires_at);
			CREATE TABLE IF NOT EXISTS guest_claims (
				id TEXT PRIMARY KEY, account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL
			);
			CREATE TABLE IF NOT EXISTS account_settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
		`);
		db.prepare("INSERT OR IGNORE INTO account_settings VALUES ('receipt_key', ?)").run(randomToken());
		this.signingKey = (db.prepare("SELECT value FROM account_settings WHERE name = 'receipt_key'").get() as { value: string }).value;
	}

	private insert(accountId: string, result: PersonalResult): void {
		this.db.prepare(`INSERT OR IGNORE INTO personal_results
			SELECT id, ?, ?, ? FROM accounts WHERE id = ?`).run(result.matchId, result.endedAt, JSON.stringify(result), accountId);
	}

	/** Called inside the same transaction as the finishing room write. */
	public record(entries: readonly OwnedResult[]): void {
		for (const { owner, result } of entries) {
			if (owner.accountId) { this.insert(owner.accountId, result); }
			else if (owner.guestId) {
				this.db.prepare("INSERT OR IGNORE INTO guest_results VALUES (?, ?, ?, ?, ?)")
					.run(randomUUID(), owner.guestId, result.matchId, result.endedAt + GUEST_RESULT_WINDOW, JSON.stringify(result));
			}
		}
	}

	public list(accountId: string, before?: { endedAt: number; matchId: string }): PersonalResult[] {
		const rows = before
			? this.db.prepare("SELECT result FROM personal_results WHERE account_id = ? AND (ended_at, match_id) < (?, ?) ORDER BY ended_at DESC, match_id DESC LIMIT 50").all(accountId, before.endedAt, before.matchId)
			: this.db.prepare("SELECT result FROM personal_results WHERE account_id = ? ORDER BY ended_at DESC, match_id DESC LIMIT 50").all(accountId);
		return (rows as { result: string }[]).map(row => JSON.parse(row.result) as PersonalResult);
	}

	public tallies(accountId: string): GameHistoryTally[] {
		return this.db.prepare(`
			WITH games AS (
				SELECT json_extract(result, '$.gameId') AS gameId, json_extract(result, '$.outcome') AS outcome
				FROM personal_results WHERE account_id = ?
			)
			SELECT gameId, SUM(outcome IN ('win', 'shared-win')) AS wins, SUM(outcome = 'loss') AS losses
			FROM games GROUP BY gameId ORDER BY gameId
		`).all(accountId) as GameHistoryTally[];
	}

	public available(guestId: string, now: number): StoredGuestResult[] {
		const rows = this.db.prepare("SELECT id, result FROM guest_results WHERE guest_id = ? AND expires_at > ? AND NOT EXISTS (SELECT 1 FROM guest_claims WHERE guest_claims.id = guest_results.id) ORDER BY expires_at DESC").all(guestId, now) as { id: string; result: string }[];
		return rows.map(row => ({ id: row.id, result: JSON.parse(row.result) as PersonalResult }));
	}

	public prune(now: number): void {
		this.db.prepare("DELETE FROM guest_results WHERE expires_at <= ?").run(now);
	}

	public claim(accountId: string, entries: readonly StoredGuestResult[]): string[] {
		const { db } = this;
		const insert = this.insert.bind(this);
		return this.db.transaction(function () {
			const confirmed: string[] = [];
			for (const { id, result } of entries) {
				const existing = db.prepare("SELECT account_id AS accountId FROM guest_claims WHERE id = ?").get(id) as { accountId: string | null } | undefined;
				if (existing && existing.accountId !== accountId) { continue; }
				if (!existing) { db.prepare("INSERT INTO guest_claims VALUES (?, ?)").run(id, accountId); }
				insert(accountId, result);
				confirmed.push(id);
			}
			return confirmed;
		})();
	}
}
