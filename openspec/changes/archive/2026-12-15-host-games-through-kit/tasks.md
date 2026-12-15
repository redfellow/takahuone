# Tasks

## 1. Before moving anything

- [x] 1.1 List every unmerged Vielä yhdet branch and worktree, agree with the user which to merge, keep or drop, and verify that no worktree holds uncommitted work the user wants
- [x] 1.2 Save reference screenshots of the landing page, lobby, table and recap at desktop and phone sizes, and verify that all eight exist

## 2. Layout

- [x] 2.1 Create `packages/kit` and `games/viela` as workspaces, rename packages to `@takahuone/*`, and verify that `npm ci` installs them
- [x] 2.2 Move Vielä yhdet's rules, protocol parts, web code, public files, tests and briefs into `games/viela` with `git mv`, and verify that `npm run check` passes
- [x] 2.3 Extend the TypeScript, Vitest, Playwright and ESLint settings to `games/`, and verify that the number of tests run has not dropped
- [x] 2.4 Add the import-direction lint rules, and verify that a kit file importing a game fails lint

## 3. Kit server and contract

- [x] 3.1 Define the game contract in the kit, implement it for Vielä yhdet, and verify with a typecheck
- [x] 3.2 Move the room host and store into the kit so that they use only the contract, and verify that the existing room and store tests pass and that the kit's source contains no game name
- [x] 3.3 Store `gameId` and per-game lobby state, convert old rooms on load and discard rooms of unknown games, and cover each with a test
- [x] 3.4 Accept a game identifier when creating a room, and test a hosted, an unknown and a missing identifier
- [x] 3.5 Check actions against the room's game, and test that another game's action is rejected
- [x] 3.6 Send each person the view their game prepares, and test with a small fake game that a hidden hand never reaches another client
- [x] 3.7 Replace the mode in the ready command with the game's ready key, and verify that the stale-ready test passes
- [x] 3.8 Keep forced test dice working through the contract's random source, and verify that production still refuses them

## 4. Kit web

- [x] 4.1 Move the room session, dialogs, navigation and settings into the kit, and verify that the browser tests pass
- [x] 4.2 Split the lobby into the kit's frame and Vielä yhdet's badge, controls and strings, and verify the lobby against the reference screenshots
- [x] 4.3 Nest Vielä yhdet's stylesheet under its own class, and verify all eight screens against the reference screenshots
- [x] 4.4 Serve game files under `/games/viela/`, including the soundboard page, and verify in the browser that nothing answers 404
- [x] 4.5 Load a game's code only when its room opens, and verify in the network log that the landing page does not fetch the table

## 5. Names and documents

- [x] 5.1 Rename environment variables, database, image, Compose project and log prefixes, and verify that `git grep VIELA_` finds nothing
- [x] 5.2 Update the README, `AGENTS.md`, `.claude/launch.json` and the OpenSpec project context, including the deployment steps, and verify that each documented command runs
- [x] 5.3 Move Vielä yhdet's specs to `openspec/specs/viela/` without text changes, and verify that `openspec validate --specs` passes

## 6. Integration

- [x] 6.1 Run `npm run check` and `npm run test:e2e`, and verify that both pass
- [x] 6.2 Play a full two-player match in the browser with a restart in the middle, and verify that it continues

## Workflow follow-up

- Archive the change in the pull request that implements it.
