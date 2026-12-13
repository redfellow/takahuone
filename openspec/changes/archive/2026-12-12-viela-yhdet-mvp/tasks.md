# Tasks

## 1. Project scaffold (from Torakkapokeri)

- [x] 1.1 Run `git init`, then copy and adapt `.gitignore`, `tsconfig.json`, `eslint.config.js`, `vitest.config.ts` and `playwright.config.ts` from `../torakkapokeri`. Verify the files exist and `git status` lists them.
- [x] 1.2 Create the npm workspace root `package.json` (name `viela-yhdet`, version `0.1.0`, Node.js 24 or newer, the same dependency set and scripts), plus `@viela/game`, `@viela/protocol`, `@viela/server` and `@viela/web` package stubs. Verify that `npm install` succeeds and `npm run typecheck && npm run lint` pass.
- [x] 1.3 Write `AGENTS.md`, adapted from Torakkapokeri: style, testing and commit rules, with the OpenSpec section simplified for a project that starts on OpenSpec. Write a short `README.md` covering orientation, `npm run dev`, environment variables, genre credit and the pub-name note. Verify that both link to `openspec/`.

## 2. Game rules (`packages/game`)

- [x] 2.1 Implement the types, the `ROUNDS` table, `GameError`/`requireCondition`, the injected `Random`, and `createMatch` (2–6 seats, random starter). Verify with tests for the "Match setup" scenarios.
- [x] 2.2 Implement the pairings and the legal-option calculation for pints, coasters, regular pubs, the one-free-pint choice and double sums. Verify with tests for the "Pairings", "Pints in hand" and "Legal moves" scenarios, plus an exhaustive check over all 1296 dice outcomes in sampled board states: no duplicate options, at most 3 pints, never past the last round, never into a regular pub.
- [x] 2.3 Implement `applyAction` for `roll`, `choose` and `taxi`: phase and active-seat checks, passing out with the flavour index, coaster placement, regular pubs sweeping rival coasters, the winner after three pubs, `lastActionAt`, and the turn log. Verify with tests for the "Turn structure", "Server dice", "Passing out", "Taking a taxi", "Claiming a regular pub", "Winning" and "Turn log" scenarios.
- [x] 2.4 Implement `skipTurn`, `removeSeat` (discards active pints, removes coasters, reopens regular pubs, passes the turn, ends with "too-few-players" below two seats) and `endMatch`. Verify with tests for the `departures` scenarios.

## 3. Protocol (`packages/protocol`)

- [x] 3.1 Define the Zod schemas: the join schema (copied), the command envelope with lobby actions, `game` (`roll`/`choose`/`taxi`) and `skip-turn`, and the `RoomView`, `MemberView` (colour and gentleman) and `OpenRoomView` types. Verify with unit tests that a roll carrying dice values parses without them, and that unknown actions such as `add-computer` are rejected.

## 4. Server (`apps/server`)

- [x] 4.1 Copy `store.ts` and its test with new naming. Verify that the store tests pass, including receipt rollback.
- [x] 4.2 Create `rooms.ts` by adapting Torakkapokeri's `runtime.ts` (origin commit `58ce948` noted in a header), without computer players, themes, votes or history. It covers:
  - beer word-list room codes and the open listing;
  - join, same-name recovery, and colour and gentleman assignment including re-pick on sit;
  - sit and stand, readiness and countdown, lobby management, host rules, rematch and return to lobby;
  - expiry, and revision and receipt checks, all routed through a game adapter.

  Verify with adapted integration tests for the `rooms`, `player-identity` and `persistence` scenarios.
- [x] 4.3 Implement `game-adapter.ts` on `packages/game`, and wire game commands, host `skip-turn` (offline, or more than 60 s since `lastActionAt`), `remove` and `end`. Verify with integration tests in which a two-socket game plays to a win, a spectator's or non-active seat's roll is rejected, and a skip at exactly 30 s is rejected while one at 61 s is accepted, using an injected clock.
- [x] 4.4 Implement restart restoration (clear countdowns and readiness, keep dice, options and `lastActionAt`), `index.ts` with `VIELA_DB`, `VIELA_COUNTDOWN_MS`, `HOST` and `PORT` (default 3002), and the dev-only `VIELA_TEST_DICE` hook, which is refused in production. Verify with a restart integration test, a test that the hook is ignored under `NODE_ENV=production`, and by `npm run dev -w @viela/server` answering `GET /api/health`.

## 5. Web client, functional (`apps/web`)

- [x] 5.1 Set up Vite (port 5174, proxy to 3002), `strings.fi.ts` (all copy, pub names and flavour lines from design decision 7), routing, and the `useRoomSession` hook adapted from Torakkapokeri: token per room, replaced and lobby-closed handling, command revision and retry. Verify by joining one room from two browser profiles under `npm run dev`.
- [x] 5.2 Build the landing page (name, create room, open-room list) and the lobby (seats with colour and gentleman, ready, sit and stand, copy invite link, open or private, remove, close). Verify that a host and a guest reach a countdown in two browsers.
- [x] 5.3 Build the board with placeholder styling and the BEM blocks and asset slots from design decision 8: 11 named pubs with round counts, coasters using the copied gentleman icons, pints, regular-pub marking, and player panels with "Vuorossa". Verify against the "Pub-crawl board" and "Coasters, pints and regular pubs" scenarios in the browser.
- [x] 5.4 Build the dice and turn controls ("Kippis!", option buttons with preview, "Vielä yhdet!" and "Taksi!"), the outcome moments (Sammuit! with flavour line, Taksi!, new regular pub, Kapakkakuningas), and host controls ("Ohita vuoro", remove, "Lopeta peli", rematch, lobby) with confirmations. Verify with a full two-browser game to a winner.
- [x] 5.5 Add the responsive phone layout with a sticky control bar, a reduced-motion setting, and the "Miten pelataan?" rules help. Verify at 375×812 with no horizontal scroll, and that reduced motion skips the dice tumbling.

## 6. Graphics and visual style (Codex via Piippu)

- [x] 6.1 Write `docs/visual-brief.md`: tone, layout constraints, the asset list, file names, sizes, colour variables and the BEM hooks from the placeholder UI, with screenshots of the placeholder board on desktop and phone. Verify that every asset slot in `apps/web/public/art/` and every BEM block is listed.
- [x] 6.2 Send the brief to Codex through Piippu's `codex-relay`, agreeing where it delivers (a branch or the working tree). Verify that Codex's reply confirms the scope and delivery location.
- [x] 6.3 Integrate Codex's assets and stylesheet. Verify that `npm run check` passes and the `visual-presentation` scenarios hold on desktop and at 375×812.
- [x] 6.4 Show each option's dice pairs inside its button (pair → sum and pub) and drop the separate dice row, keeping the four dice in the passed-out moment. Fine-tune the spacing, contrast, coaster legibility in crowded pubs, and outcome timing. Verify with screenshots of a six-player board and each outcome moment, and record any follow-up asks back to Codex through Piippu.
  - 2026-12-11: screenshotted a scripted six-player game on desktop and at 375×812: option buttons, roll-again/taxi, taxi, new kantapaikka, Kapakkakuningas, and crowded pubs 6–8. The passed-out moment was checked earlier. The outcome pop-ups read clearly, and coasters in crowded pubs stay apart by colour and gentleman.
  - The active player's card in the turn controls grew from 3rem to 5rem on desktop.
  - No follow-up asks for Codex.

## 7. Browser tests (`tests/e2e`)

- [x] 7.1 Write Playwright scenarios using two browser contexts and `VIELA_TEST_DICE`:
  - create, join and ready up;
  - play turns ending in a taxi, a passing out and a regular-pub claim;
  - a spectator joins mid-match and sees the board;
  - a refresh keeps the seat;
  - the host skips an idle player;
  - a game is played to Kapakkakuningas;
  - the phone viewport has no horizontal scroll.

  Verify that `npm run test:e2e` passes.

## 8. Release readiness

- [x] 8.1 Adapt the `Dockerfile`, `compose.yaml`, `.dockerignore` and `ops/backup.ts` with the new names, database path and port. Verify that `docker build` succeeds and the container answers `/api/health`.
  - 2026-12-11, Docker Desktop (engine 29.10.1): `docker build` succeeded. The container answered `GET /api/health` with `{"ok":true}`, served the web app at `/`, and passed the compose health-check command. With `VIELA_TEST_DICE=1` the production container logged that the hook is ignored.
- [x] 8.2 Run the integration checks `npm run check` and `npm run test:e2e` on a clean `npm ci`, and record the results in the change. Verify that both commands exit 0.
  - 2026-12-11, Node.js 26.13.1, npm 11.20.0: `npm ci` succeeded; `npm run check` exited 0 (typecheck, lint, 54 Vitest tests in 6 files); `npm run test:e2e` exited 0 (4 Playwright scenarios).

## Workflow follow-up

- Play-test with the friend group before archiving. (The pub names were confirmed on 2026-12-11.)
- Archive the change with `openspec archive viela-yhdet-mvp` once accepted, and verify that the specs land in `openspec/specs/`.
