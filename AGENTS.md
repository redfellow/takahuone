# Repository Guidelines

This is the shared instruction file for every coding agent working here. Codex reads it directly; Claude Code reads it through `CLAUDE.md`, which only imports this file. Put project rules here, never in an agent-specific file, so that every agent follows the same rules.

## Ways of Working

- Find current and planned work in `openspec/changes/`; `openspec instructions apply --change <name>` lists a change's remaining tasks.
- Every change goes through a pull request. Branch from an up-to-date `main`, push the branch and open a PR. Never push to `main`.
- A PR explains its purpose, lists the validation that was run, and includes screenshots for interface changes.
- Leave other people's branches and PRs alone unless the user asks you to work on them. Contributors may be adding commits to them.
- When the user asks you to commit, open a PR, or add to an existing PR, commit without asking for separate approval of the commit message. For other commits, propose the message and wait for approval. Use an uppercase Conventional Commits type in brackets, such as `[FEAT] Add game setup` or `[FIX] Validate player count`.
- Commits never carry a `Co-authored-by` line for an assistant, whatever an agent's own defaults say.
- Only run `npm run build` when the user asks for it.
- Requirements go into OpenSpec changes, not into README or docs (see Specifications).
- The repository is public. Keep briefs, plans, concept art, rejected variants and other working documents out of it. A game's `docs` folder holds only the screenshots its README shows and hosting guides.
- Credit the board games that inspired the games only in the Credits section of the root `README.md`.

## Project Structure & Module Organization

Takahuone is one app that hosts several games. The TypeScript workspace contains:

- `packages/kit`: what the games share. `src/server` has rooms, identity, storage and sockets; `src/web` has the room session, the lobby and the dialogs; `src/protocol.ts` has the messages between them. The kit never names a game.
- `games/<id>`: one game with its rules, server and web parts, `public` files, docs and `tests/e2e`. It plugs into the kit through the contracts in `packages/kit/src/server/contract.ts` and `packages/kit/src/web/contract.ts`.
- `apps/server` (Fastify/Socket.IO/SQLite) and `apps/web` (React/Vite): thin hosts that list the games.

Imports go one way: apps → games → kit. Games never import each other, and browser code never imports server code. ESLint enforces this.

A game's `public` folder is served under `/games/<id>/`, so refer to its files with that prefix. Nest a game's stylesheet under its root class, and prefix its `@keyframes` with the game's name.

Unit and integration tests live beside source. Graphics and visual styling of Vielä yhdet are produced by Codex and live under `games/viela/public/art` and `games/viela/src/web/style.css`.

The room, lobby, identity and persistence layer was adapted from `../torakkapokeri` (commit `58ce948`). When fixing a bug there, check whether the sibling project has the same bug.

## Specifications

- `openspec/specs/` is canonical for approved requirements. `openspec/changes/` contains proposed or in-progress changes, not approved current behavior.
- Capture new or changed requirements through OpenSpec changes (`openspec-propose`). Do not write requirements into README or docs.
- Archive an OpenSpec change in the same pull request that implements it: once its tasks are done, sync its delta specs into `openspec/specs/` and move it to `openspec/changes/archive/`.
- OpenSpec archival, Git integration, deployment and user acceptance are separate statuses. An archive operation alone establishes none of the others.

## Build, Test, and Development Commands

- `npm ci`: install locked dependencies on Node.js 24 or newer.
- `npm run dev`: start the local server and browser app.
- `npm run check`: typecheck, lint, and run Vitest tests.
- `npm run test:e2e`: run Chrome scenarios, including phone-sized viewports. Add `-- --project <id>` for one game, or `-- --project hub` for the front page.
- `npm run test:e2e:changed`: run the Chrome scenarios that the branch's changes can affect, compared with `origin/main` or, for a stacked branch, with `-- <base branch>`.
- `npm run build`: generate production browser assets. Only run build commands when the user requests them.
- `npm start`: start the server with existing production assets.

In development the server listens on port 3002 and Vite on 5174; set `PORT=3002` explicitly when a tool sets `PORT` itself. Set `TAKAHUONE_TEST_DICE=1` to force dice through `POST /api/test/dice {roomId, dice}` (refused in production). To test with two players, use two browser profiles or Playwright contexts, because tabs in one profile share a seat.

## Formatting & Style

- Strictly use Stroustrup braces: put `else`, `catch`, and `finally` on a new line after the closing brace.
- Indent with tabs; use spaces for YAML indentation.
- Use explicit semicolons, double-quoted strings, and backticks for templates.
- Avoid arrow functions unless they are one-liners.
- Use BEM CSS classes: `block`, `block__element`, `block--modifier`, and `block__element--modifier`.
- All player-facing text is Finnish and lives in a `strings.fi.ts`: shared texts in `packages/kit/src/web`, the front page's in `apps/web/src`, each game's in `games/<id>/src/web` (server errors are Finnish at their source).
- ESLint and ESLint Stylistic enforce the configured conventions.

## TypeScript Guidelines

- Never use `any`. Use `unknown` for dynamic data and narrow with runtime guards or schemas.
- Specify return types on exported and public functions.
- Use `readonly` and `as const` for fixed configurations.

## Node.js Guidelines

- Use ESM imports and prefix built-in modules with `node:`.
- Prefer `async`/`await` over Promise chains.
- Throw custom `Error` classes. Never swallow errors in empty `catch` blocks.

## Testing Guidelines

Use Vitest `*.test.ts` files for rules and server integration, and Playwright `*.spec.ts` for browser behavior. Test legal-move invariants, command races, idempotent retries and restart recovery. Add regression tests for meaningful fixes.

## Security & Configuration

Never commit secrets. Use configuration placeholders and ignore local environment files and generated artifacts.
