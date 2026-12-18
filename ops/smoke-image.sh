#!/bin/sh

set -eu

if [ "$#" -ne 1 ]; then
	echo "Usage: sh ops/smoke-image.sh <local-tag>" >&2
	exit 2
fi

container="$(docker run --pull=never --detach --init --network none -- "$1")"
cleanup()
{
	status="$?"
	trap - EXIT INT TERM
	if [ "$status" -ne 0 ]; then
		docker logs "$container" >&2 || true
	fi
	if ! docker rm --force --volumes "$container" >/dev/null && [ "$status" -eq 0 ]; then
		status=1
	fi
	exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

docker exec -i "$container" node --input-type=module - <<'JS'
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import Database from "better-sqlite3";

async function request(path, options) {
	const response = await fetch(`http://127.0.0.1:3002${path}`, { signal: AbortSignal.timeout(2000), ...options });
	assert.ok(response.ok, `${path}: HTTP ${response.status}`);
	return response;
}

for (let attempt = 1; ; attempt++) {
	let health;
	try { health = await request("/api/health"); }
	catch (error) {
		if (attempt === 30) { throw error; }
		await delay(1000);
		continue;
	}
	assert.equal((await health.json()).ok, true);
	break;
}

const html = await (await request("/")).text();
assert.match(html, /<div id="root">/);
const bundle = html.match(/\bsrc="(\/assets\/[^"\s]+\.js)"/)?.[1];
assert.ok(bundle, "The front page must link to the production bundle");
for (const [path, contentType] of [
	[bundle, /javascript/],
	["/games/viela/art/logo.svg", /^image\/svg\+xml/],
	["/games/roachlike/images/cards.png", /^image\/png/],
	["/games/kaamoskuume/art/favicon.png", /^image\/png/],
	["/games/snagari/art/favicon.svg", /^image\/svg\+xml/]
]) {
	const response = await request(path, { method: "HEAD" });
	assert.match(response.headers.get("content-type") ?? "", contentType, `Asset: ${path}`);
}

const rooms = [];
for (const gameId of ["viela", "roachlike", "kaamoskuume", "snagari"]) {
	const response = await request("/api/rooms", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ gameId })
	});
	const { id } = await response.json();
	assert.ok(typeof id === "string" && id.length > 0, `Room ID for ${gameId}`);
	const room = await (await request(`/api/rooms/${encodeURIComponent(id)}`)).json();
	assert.equal(room.gameId, gameId);
	rooms.push({ id, gameId });
}

const db = new Database(process.env.TAKAHUONE_DB, { readonly: true, fileMustExist: true });
try {
	const select = db.prepare("SELECT state FROM rooms WHERE id = ?");
	for (const { id, gameId } of rooms) {
		const row = select.get(id);
		assert.ok(row, `Saved room for ${gameId}`);
		assert.equal(JSON.parse(row.state).gameId, gameId);
	}
}
finally { db.close(); }

console.log("Takahuone image smoke passed: health, web bundle, all game assets and persisted rooms.");
JS
