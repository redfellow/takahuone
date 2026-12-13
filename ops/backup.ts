import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Store } from "../apps/server/src/store";

class BackupError extends Error {}

const source = resolve(process.env.VIELA_DB ?? "data/viela-yhdet.sqlite");
const destination = process.argv[2];
if (!destination) { throw new BackupError("Usage: npm run backup -- <destination.sqlite>"); }
if (!existsSync(source)) { throw new BackupError("Source database does not exist."); }
if (existsSync(resolve(destination))) { throw new BackupError("Choose a new backup filename; existing files are not overwritten."); }
mkdirSync(dirname(resolve(destination)), { recursive: true });
const store = new Store(source);
try { await store.backup(resolve(destination)); console.log(`Backup saved: ${resolve(destination)}`); }
finally { store.close(); }
