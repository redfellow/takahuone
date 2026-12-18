import { createHash, randomBytes, randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { profileLookSchema, type PlayerProfile, type ProfileLookChoice } from "../protocol";

export function randomToken(): string { return randomBytes(32).toString("base64url"); }
export function tokenDigest(token: string): string { return createHash("sha256").update(token).digest("hex"); }

export class AccountStore {
	constructor(private readonly db: Database.Database) {
		db.exec(`
			CREATE TABLE IF NOT EXISTS accounts (
				id TEXT PRIMARY KEY, google_subject TEXT NOT NULL UNIQUE,
				name TEXT NOT NULL DEFAULT '', looks TEXT NOT NULL DEFAULT '{}',
				coaster_id TEXT UNIQUE, coaster BLOB
			);
			CREATE TABLE IF NOT EXISTS account_sessions (
				digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
				expires_at INTEGER NOT NULL
			);
			CREATE INDEX IF NOT EXISTS account_sessions_owner ON account_sessions(account_id);
			CREATE TABLE IF NOT EXISTS login_challenges (
				digest TEXT PRIMARY KEY, guest TEXT NOT NULL, expires_at INTEGER NOT NULL
			);
		`);
	}

	public challenge(nonce: string, guest: string, now: number): void {
		this.db.prepare("DELETE FROM login_challenges WHERE expires_at <= ?").run(now);
		this.db.prepare("INSERT INTO login_challenges VALUES (?, ?, ?)").run(tokenDigest(nonce), guest, now + 10 * 60 * 1000);
	}

	public signIn(subject: string, nonce: string, guest: string, previous: string | undefined, now: number, expiresAt: number): string | null {
		const { db } = this;
		return this.db.transaction(function () {
			const used = db.prepare("DELETE FROM login_challenges WHERE digest = ? AND guest = ? AND expires_at > ?").run(tokenDigest(nonce), guest, now);
			if (!used.changes) { return null; }
			db.prepare("INSERT INTO accounts (id, google_subject) VALUES (?, ?) ON CONFLICT(google_subject) DO NOTHING").run(randomUUID(), subject);
			const account = db.prepare("SELECT id FROM accounts WHERE google_subject = ?").get(subject) as { id: string };
			db.prepare("DELETE FROM account_sessions WHERE expires_at <= ?").run(now);
			if (previous) { db.prepare("DELETE FROM account_sessions WHERE digest = ?").run(tokenDigest(previous)); }
			const token = randomToken();
			db.prepare("INSERT INTO account_sessions VALUES (?, ?, ?)").run(tokenDigest(token), account.id, expiresAt);
			return token;
		})();
	}

	public session(token: string | undefined, now: number): string | undefined {
		if (!token) { return undefined; }
		const row = this.db.prepare("SELECT account_id AS id FROM account_sessions WHERE digest = ? AND expires_at > ?").get(tokenDigest(token), now) as { id: string } | undefined;
		return row?.id;
	}

	public profile(id: string): PlayerProfile | null {
		const row = this.db.prepare("SELECT name, looks, coaster_id AS coasterId FROM accounts WHERE id = ?").get(id) as { name: string; looks: string; coasterId: string | null } | undefined;
		if (!row) { return null; }
		const stored: unknown = JSON.parse(row.looks);
		const current = profileLookSchema.safeParse(stored);
		// Earlier profiles stored one choice per game. Keep their first saved valid choice.
		const legacy: unknown[] = stored && typeof stored === "object" ? Object.values(stored) : [];
		const look = current.success ? current.data : legacy.find((choice): choice is ProfileLookChoice => profileLookSchema.safeParse(choice).success) ?? "";
		return { name: row.name, look, coasterId: row.coasterId };
	}

	public updateProfile(id: string, name: string, look: ProfileLookChoice): PlayerProfile | null {
		this.db.prepare("UPDATE accounts SET name = ?, looks = ? WHERE id = ?").run(name, JSON.stringify(look), id);
		return this.profile(id);
	}

	/** A new coaster becomes the default look, because uploading one says the player wants to be seen with it. Removing it leaves the choice to the table. */
	public setCoaster(id: string, image: Buffer | null): PlayerProfile | null {
		const look = image ? JSON.stringify("custom") : null;
		this.db.prepare("UPDATE accounts SET coaster_id = ?, coaster = ?, looks = CASE WHEN ? IS NOT NULL THEN ? WHEN looks = ? THEN ? ELSE looks END WHERE id = ?")
			.run(image ? randomUUID() : null, image, look, look, JSON.stringify("custom"), JSON.stringify(""), id);
		return this.profile(id);
	}

	public coaster(id: string): Buffer | undefined {
		return (this.db.prepare("SELECT coaster FROM accounts WHERE coaster_id = ?").get(id) as { coaster: Buffer } | undefined)?.coaster;
	}

	public signOut(token: string): void {
		this.db.prepare("DELETE FROM account_sessions WHERE digest = ?").run(tokenDigest(token));
	}

	public delete(id: string): void {
		this.db.prepare("DELETE FROM accounts WHERE id = ?").run(id);
	}
}
