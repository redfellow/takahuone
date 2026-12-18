# Takahuone

**Takahuone** ("the back room") is one web app where a group of friends plays browser games together, usually over a video call. One person makes a table and shares its link, and everyone joins with just a name. The interface is in Finnish.

To host it for your own friends, see the [showcase page and hosting guide](https://redfellow.github.io/takahuone/) (in Finnish).

| Game | Players | |
| --- | --- | --- |
| [Vielä yhdet](games/viela/README.md) | 2–6 | A push-your-luck dice game: a pub crawl through Tampere |
| [Örkkipokka](games/roachlike/README.md) | 2–6 | A bluffing card game where the truth does not matter |
| [Kaamoskuume](games/kaamoskuume/README.md) | 2–6 | A push-your-luck gold hunt in the polar night, with one shared bundle of torches |
| [Saunapeli](games/sauna/README.md) (working title) | 2–6 | A bluffing card game: a sauna contest with rising claims that anyone may doubt |

![Vielä yhdet: eleven Tampere pubs, player coasters on their rounds, and the turn panel](games/viela/docs/screenshots/table-desktop.jpg)

![Örkkipokka in its Herrasmiespokeri theme: four players around the table, a face-down card with its claim, and your own hand](games/roachlike/docs/screenshots/table-desktop.jpg)

## How it is built

A TypeScript monorepo. Imports go one way, from the apps to the games to the kit, and lint enforces it.

- `packages/kit`: everything the games share. Its server part (Fastify, Socket.IO and SQLite) handles rooms, invite links, reconnects, retried and stale commands, and restoring matches after a restart. Its web part (React) has the room session, the lobby and the dialogs.
- `games/<id>`: one folder per game, with its rules, its table, its art and sounds, and its tests.
- `apps/server` and `apps/web`: thin hosts that list the games. The web app also has the front page.

A game plugs into the kit by filling in two contracts: [GameServer](packages/kit/src/server/contract.ts) for its rules and [GameWeb and GameRoom](packages/kit/src/web/contract.ts) for its look. It is then added to `apps/server/src/games.ts` and `apps/web/src/games.ts`, its `package.json` is copied in the `Dockerfile`, and `ops/smoke-image.sh` checks that the image serves it.

### Adding a game

1. Make a folder `games/<id>` with a `package.json` named `@takahuone/<id>` that exports `./server` (`src/server.ts`) and `./web` (`src/web/index.tsx`). Run `npm install` once so the workspace links the new package.
2. In `src/server.ts`, export a `GameServer`: seat limits, the schemas of moves and lobby choices, the lobby state with each player's look, and the match itself. Computer players, match history and seat replacement are optional parts of the contract.
3. In `src/web/index.tsx`, export the result of `gameWeb(...)`: the card on the front page, the invite page, the logo and the rules. Its `loadRoom` imports `./room`, which exports the result of `gameRoom(...)` with the lobby choices and the table. The room code loads only when a table of that game opens.
4. Draw everything inside the game's `rootClass`, nest its stylesheet under that class, and prefix its `@keyframes` with the game's name. Put player-facing text in `src/web/strings.fi.ts` and static files in `public/`, which is served under `/games/<id>/`.
5. Add the game to both `apps/server/src/games.ts` and `apps/web/src/games.ts`, in the same place in each list.
6. Put unit tests beside the source and browser tests in `tests/e2e`; `npm run check` and `npm run test:e2e` find them without further setup. Write the game's requirements as an OpenSpec change whose specs go under `openspec/specs/<id>`.

The new game then appears on the front page, and a host can change an existing table to it in the lobby. To remove a game, take it out of both lists and delete its folder, then run `npm install`. On the next start the server discards rooms that are playing it; a room that only played it earlier keeps its other games.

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
| `TAKAHUONE_COMPUTER_DELAY_MS` | the game's own pace | Delay before a computer player acts, in every game: otherwise 4300 ms in Örkkipokka, 2200 ms in Kaamoskuume and 2600 ms in Saunapeli, where computers also keep the pause after a card |
| `TAKAHUONE_GOOGLE_CLIENT_ID` | unset | Google OAuth client ID that turns on Google sign-in; see [Google sign-in](#google-sign-in) |
| `TAKAHUONE_TEST_DICE` | unset | Set to `1` to enable test dice outside production |
| `TAKAHUONE_HTTP_PORT` | `18890` | Host port exposed by Docker Compose |
| `TAKAHUONE_RELEASE` | `dev` | Local Compose image tag (`takahuone:<tag>`) |
| `TAKAHUONE_IMAGE` | chosen by the deploy command | Full tag or digest for the registry Compose override; set it explicitly when using the override directly |

## Deployment

```sh
docker compose up -d --build
```

The app answers on port 18890. For published images, see the [Takahuone release and deployment guide](games/roachlike/docs/releasing.md).

Takahuone deployments with the current Örkkipokka and Kaamoskuume audio are noncommercial only. See the sound effects by elevenlabs.io in [Örkkipokka](games/roachlike/SOURCES.md#sound-effects-by-elevenlabsio) and [Kaamoskuume](games/kaamoskuume/public/audio/SOURCES.md) for attribution and terms.

### Google sign-in

Players can sign in with Google so that their match history and choices follow them from one device to another. Without a client ID the profile page says that sign-in is not in use, and everyone plays as a guest.

1. In the Google Cloud Console, open **APIs & Services → Credentials** and create an **OAuth client ID** of type **Web application**. If asked, set up the OAuth consent screen first: an app name and a support email are enough.
2. Under **Authorized JavaScript origins**, add the address the site is served at, such as `https://takahuone.example.com`. No redirect URI is needed: the site uses Google's sign-in button and receives the token directly.
3. Put the client ID in the `.env` file next to `compose.yaml` on the server:

   ```sh
   TAKAHUONE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```

4. Restart the service with `docker compose up -d`.

The client ID is not a secret, since every browser sees it, and there is no client secret to store. To check the setting, open `/api/account` on the site: `clientId` shows the ID instead of `null`.

### Moving from the old Vielä yhdet deployment

The previous Vielä yhdet deployment used its own Compose project, SQLite filename and `VIELA_` variables. Rooms expire after 30 idle minutes, so the simplest move is to start Takahuone empty after the old tables finish. Use the `TAKAHUONE_` settings above in the new deployment.

The old Vielä yhdet database is compatible. To carry over rooms, stop the old service, take a SQLite backup, and restore it as `/data/takahuone.sqlite` in the **new** volume before first start. Confirm the destination is empty and the restored file is writable by container UID 1000. Do not copy a live SQLite main file or overwrite an existing Takahuone database. Keep the old volume untouched so you can restart the old service if needed.

## Trust model

The app is made for a group of friends. Anyone with a table's link can join, and joining with the exact name of a disconnected player takes over their seat without confirmation. Keep the link within the group.

## Licence

The source code is licensed under the [GNU General Public License v3.0 or later](LICENSE). Game artwork and audio are not covered by that licence. Please do not reuse Vielä yhdet's assets; its [README](games/viela/README.md) names their sources. See [Örkkipokka asset credits — sound effects by elevenlabs.io](games/roachlike/SOURCES.md) for sources and terms.

## Credits

Each game takes its rules or genre from a board game. The themes, texts and art are our own, and Takahuone is not affiliated with the designers or publishers.

| Game | Inspired by |
| --- | --- |
| Vielä yhdet | *Can't Stop* by Sid Sackson (1980): the push-your-luck genre |
| Örkkipokka | [*Cockroach Poker*](https://en.wikipedia.org/wiki/Cockroach_Poker) (*Kakerlakenpoker*) by Jacques Zeimet, published by Drei Magier Spiele (2004): the rules, from the [publisher's rulebook](https://www.dreimagier.de/files/Onlinespiele/Produkte/40829%20-%20Kakerlakenpoker/40829_Kakerlakenpoker_DE_GB_FR_IT.pdf) |
| Kaamoskuume | *Deep Sea Adventure* by Jun and Goro Sasaki, published by Oink Games: the structure of the rules |
| Saunapeli | *Spicy* by Zoltán Győri, published by HeidelBÄR Games (2020): the rules |

## Contributors

- [redfellow](https://github.com/redfellow): the games, the app and its upkeep
- [jtieli](https://github.com/jtieli): the lobby background of Vielä yhdet and its Bat-Signal easter egg
