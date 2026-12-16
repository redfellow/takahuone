# Takahuone

**Takahuone** ("the back room") is one web app where a group of friends plays browser games together, usually over a video call. One person makes a table and shares its link, and everyone joins with just a name. The interface is in Finnish.

| Game | Players | |
| --- | --- | --- |
| [Vielä yhdet](games/viela/README.md) | 2–6 | A push-your-luck dice game: a pub crawl through Tampere |
| [Örkkipokka](games/roachlike/README.md) | 2–6 | A bluffing card game based on Cockroach Poker |

![Vielä yhdet: eleven Tampere pubs, player coasters on their rounds, and the turn panel](games/viela/docs/screenshots/table-desktop.jpg)

![Örkkipokka in its Herrasmiespokeri theme: four players around the table, a face-down card with its claim, and your own hand](games/roachlike/docs/screenshots/table-desktop.jpg)

## How it is built

A TypeScript monorepo. Imports go one way, from the apps to the games to the kit, and lint enforces it.

- `packages/kit`: everything the games share. Its server part (Fastify, Socket.IO and SQLite) handles rooms, invite links, reconnects, retried and stale commands, and restoring matches after a restart. Its web part (React) has the room session, the lobby and the dialogs.
- `games/<id>`: one folder per game, with its rules, its table, its art and sounds, and its tests.
- `apps/server` and `apps/web`: thin hosts that list the games. The web app also has the front page.

A game plugs into the kit by filling in two contracts: [GameServer](packages/kit/src/server/contract.ts) for its rules and [GameWeb and GameRoom](packages/kit/src/web/contract.ts) for its look. It is then added to `apps/server/src/games.ts` and `apps/web/src/games.ts`.

Requirements are written as [OpenSpec](openspec/) specifications: the approved [specs](openspec/specs/) and the archived [changes](openspec/changes/archive/) that produced them. Most of the code was written by AI coding assistants (Claude Code and Codex) working from those specifications, following [AGENTS.md](AGENTS.md).

## Running it

Use Node.js 24 or newer.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5174**, create a table and share its `/r/...` link. To play as several people on one computer, use separate browser profiles: tabs in one profile share a seat.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the server and Vite, watching for changes |
| `npm run check` | Typecheck, lint, and run the unit and integration tests |
| `npm run test:e2e` | Run the Chrome scenarios against the development servers |
| `npm run build` | Build the browser app for production |
| `npm start` | Start the server, serving the built app when it exists |
| `npm run backup -- <file>` | Copy the database to a new file, also while the server runs |

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address (Docker uses `0.0.0.0`) |
| `PORT` | `3002` | Server port |
| `TAKAHUONE_DB` | `data/takahuone.sqlite` | SQLite database path; use an absolute path in deployment |
| `TAKAHUONE_COUNTDOWN_MS` | `5000` | Lobby countdown before a match starts |
| `TAKAHUONE_WEB_PORT` | `5174` | Vite development port |
| `TAKAHUONE_COMPUTER_DELAY_MS` | `4300` | Delay before an Örkkipokka computer player acts |
| `TAKAHUONE_TEST_DICE` | unset | Set to `1` to enable Vielä test dice outside production |
| `TAKAHUONE_HTTP_PORT` | `18890` | Host port exposed by Docker Compose |
| `TAKAHUONE_RELEASE` | `dev` | Local Compose image tag (`takahuone:<tag>`) |
| `TAKAHUONE_IMAGE` | chosen by the deploy command | Full tag or digest for the registry Compose override; set it explicitly when using the override directly |

## Deployment

```sh
docker compose up -d --build
```

The app answers on port 18890. For published images, see the [Takahuone release and deployment guide](games/roachlike/docs/releasing.md).

### Moving from standalone Roachlike

1. Leave standalone Roachlike running on port 18889. Start Takahuone separately on port 18890 with its own database volume.
2. On Takahuone, verify the landing page, create and join a new Örkkipokka table, and check that your reverse proxy forwards both HTTP and Socket.IO traffic. See the [Nginx example](ops/nginx.conf.example).
3. When no one is playing on the old service, switch its public route or reverse-proxy upstream from port 18889 to 18890. Share fresh Takahuone table links: old Roachlike matches, room links and history are not migrated.
4. Keep the old deployment and database intact until the switch is accepted. To roll back, ensure the old service is running and point the route back to port 18889. It resumes against its unchanged database; Takahuone matches do not move back with the route.

Takahuone deployments with the current Örkkipokka audio are noncommercial only. See [sound effects by elevenlabs.io](games/roachlike/SOURCES.md#sound-effects-by-elevenlabsio) for attribution and terms.

### Moving from the old Vielä yhdet deployment

The previous Vielä yhdet deployment used its own Compose project, SQLite filename and `VIELA_` variables. Rooms expire after 30 idle minutes, so the simplest move is to start Takahuone empty after the old tables finish. Use the `TAKAHUONE_` settings above in the new deployment.

Unlike the standalone Roachlike database, the old Vielä yhdet database is compatible. To carry over rooms, stop the old service, take a SQLite backup, and restore it as `/data/takahuone.sqlite` in the **new** volume before first start. Confirm the destination is empty and the restored file is writable by container UID 1000. Do not copy a live SQLite main file or overwrite an existing Takahuone database. Keep the old volume untouched so you can restart the old service if needed.

## Trust model

The app is made for a group of friends. Anyone with a table's link can join, and joining with the exact name of a disconnected player takes over their seat without confirmation. Keep the link within the group.

## Licence

The source code is licensed under the [GNU General Public License v3.0 or later](LICENSE). Game artwork and audio are not covered by that licence. Please do not reuse Vielä yhdet's assets; its [README](games/viela/README.md) names their sources. See [Örkkipokka asset credits — sound effects by elevenlabs.io](games/roachlike/SOURCES.md) for sources and terms.
