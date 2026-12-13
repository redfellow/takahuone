# Vielä yhdet

**Vielä yhdet** ("one more round") is a Finnish browser dice game for 2–6 friends, played over a video call. It is a push-your-luck pub crawl through Tampere: roll four dice, pair them up, and push your pints up the pubs' rounds. Each roll can take you further, or make you pass out and lose the whole turn.

![A night in progress: eleven Tampere pubs, player coasters on their rounds, and the turn panel](docs/screenshots/table-desktop.jpg)

## How a night goes

![The front page: "Vielä yhdet?" over a Tampere pub, with the Kokoa porukka button](docs/screenshots/front-page.webp)

1. **Kokoa porukka.** The host makes a table and shares its link. Everyone picks a painted character coaster and a drink colour, and taps *Olen valmis*.
2. **Tilaa kalja.** On your turn you roll four dice and choose how to pair them. Each pair's sum moves one of your three pints up a pub, numbered 2–12. Pub 7 is the longest crawl, 2 and 12 the shortest.
3. **Vielä yhdet?** Roll again to go further, or call ***Taksi!*** to bank your pints as coasters.
4. **Sammuit!** If no pairing fits your pints, you pass out and the turn's progress spills.
5. **Kantapaikka.** Reaching the top of a pub makes it your regular, and the other players lose it. The first player with three regular pubs is crowned ***Kapakkakuningas***.

| Lobby | Phone |
| --- | --- |
| ![The lobby with the game modes, character coasters and drink colours](docs/screenshots/lobby.webp) | ![The table on a phone, with the turn panel under the board](docs/screenshots/table-phone.jpg) |

The game runs in the browser on desktop and phones, upright or sideways. It has thrown 3D dice, pouring beer, bar sounds and a recap at the end of the night. Every interface text is in Finnish.

## How it is built

A TypeScript monorepo:

- `packages/game`: the dice rules as pure functions, tested exhaustively over all 1,296 rolls.
- `packages/protocol`: Zod schemas for commands and the views sent to players.
- `apps/server`: Fastify and Socket.IO with SQLite. It handles rooms, invite links, reconnects, retried and stale commands, and restoring matches after a restart.
- `apps/web`: React and Vite, with WebGL dice and Web Audio.
- `tests/e2e`: Playwright scenarios on desktop and touch phones.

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
| `npm run portraits` | Cut the coaster heads from the character paintings |

The server can also run in Docker with `compose.yaml`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind address (Docker uses `0.0.0.0`) |
| `PORT` | `3002` | Server port |
| `VIELA_DB` | `data/viela-yhdet.sqlite` | SQLite database path; use an absolute path in deployment |
| `VIELA_COUNTDOWN_MS` | `5000` | Lobby countdown before a night starts |
| `VIELA_WEB_PORT` | `5174` | Vite development port |
| `VIELA_TEST_DICE` | unset | Development and tests only: allows forcing dice; refused when `NODE_ENV=production` |

## Trust model

The game is made for a group of friends. Anyone with a table's link can join, and joining with the exact name of a disconnected player takes over their seat without confirmation. Keep the link within the group.

## Credits and licence

The game follows the push-your-luck genre of *Can't Stop* by Sid Sackson (1980). It is an original game with its own theme, art and text. The pub names are a fond nod to legendary Tampere pubs and imply no affiliation. Likewise, the Karva, Olot and Laura coasters are parodies of Finnish beers and imply no affiliation with any brewery.

The character coasters are cartoon paintings; the original gentlemen come from the Herrasmiespokeri theme of the sibling project Torakkapokeri. The fonts are Alfa Slab One and Caveat (SIL Open Font License), self-hosted from `@fontsource`. Most sounds are synthesized in the browser; the pours and the cheer were generated with ElevenLabs Sound Effects. See [apps/web/public/audio/SOURCES.md](apps/web/public/audio/SOURCES.md).

Thanks to jtieli for the lobby background and the Bat-Signal easter egg.

The source code is licensed under the [GNU General Public License v3.0 or later](LICENSE). The artwork, character paintings and sounds under `apps/web/public/` are not covered by that licence; please do not reuse them.
