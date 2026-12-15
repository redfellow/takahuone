# Tasks

## 1. Before the import

- [x] 1.1 Settle roachlike's open work with the user, including pull request 22 and the `codex/harvaaja-card-artwork` branch, and verify that nothing wanted is missing from its `main`
- [x] 1.2 Get the user's confirmation that roachlike may be published under GPL-3.0, check the terms of its sounds and images, and record their sources in `games/roachlike`
- [x] 1.3 Save reference screenshots of roachlike's landing page, lobby, table and recap in both themes at desktop and phone sizes, and verify that all sixteen exist

## 2. Import (its own pull request, merged with a merge commit)

- [x] 2.1 Import roachlike's `main` into `games/roachlike` with full history, keep it out of the workspaces, lint and tests until section 4, and verify that `git log` shows its 93 commits and that `npm run check` still passes

## 3. Contract abilities

- [x] 3.1 Add the three seat-removal outcomes and the waiting seat to the kit, and test each outcome with a fake game
- [x] 3.2 Add seat requests and votes for games that can replace a person, and verify with roachlike's vote tests run against the kit
- [x] 3.3 Add computer members, their readiness, the room timer and restart recovery, and verify with roachlike's computer tests run against the kit
- [x] 3.4 Let games keep history in their lobby state and keep such rooms alive, and test rematch, restart and last disconnect
- [x] 3.5 Let a removed person return by name as a spectator, and test it for both games

## 4. Roachlike on the kit

- [ ] 4.1 Make roachlike one workspace package with rules, server and web entry points, remove its own server, store, build and lint files, and verify that its rules tests pass unchanged
- [ ] 4.2 Implement the contract for roachlike, including themes, icons, views and notices, and verify that its ported server tests pass
- [ ] 4.3 Test that no message to any client holds a card identity that client must not know, through a full match with spectators and computers
- [ ] 4.4 Port its lobby to the kit's frame and its table, recap and dialogs into the game's web entry, and verify with its browser tests
- [ ] 4.5 Nest its styles under its own class and serve its files from `/games/roachlike/`, and verify all sixteen screens against the reference screenshots

## 5. Landing page

- [ ] 5.1 Return the game and its public look from `GET /api/rooms/:id`, add the game to the open-room list, require a game when creating a room, and test each
- [ ] 5.2 Write a short visual brief for Takahuone and get its landing artwork and styling from Codex, and verify that the files are in `apps/web`
- [ ] 5.3 Build the landing page with game choice, open rooms and remembered name, and verify with a browser test that creates a room for each game
- [ ] 5.4 Show the join page in the room's own game and theme, and verify with a browser test that follows a link to each game
- [ ] 5.5 Verify the landing page at desktop and phone sizes, with keyboard only and with reduced motion

## 6. Specs, documents and deployment

- [ ] 6.1 Move roachlike's specs to `openspec/specs/roachlike/`, fold its room, persistence and identity rules into the shared ones, correct what this change settles, and verify that `openspec validate --specs` passes
- [ ] 6.2 Update roachlike's migration index and documents for their new paths, and verify that no relative link is broken
- [ ] 6.3 Move the image workflow and deploy scripts here under the new image name, and verify with a run that builds and smoke-tests the image without publishing it
- [ ] 6.4 Document both games, all `TAKAHUONE_` variables and the deployment switch in the README, and verify that each documented command runs

## 7. Integration

- [ ] 7.1 Run `npm run check` and `npm run test:e2e`, and verify that both games' suites pass
- [ ] 7.2 Run a room of each game at the same time in the browser, restart the server in the middle, and verify that both continue

## Workflow follow-up

- Archive the change in the pull request that completes it.
- Archive the `roachlike-poker` repository when the user confirms that the new deployment works.
