# Tasks

## 1. Rules engine

- [x] 1.1 Create the `games/kaamoskuume` workspace package with its `package.json` and link it with `npm install`; verify that `npm run typecheck` and `npm run lint` pass
- [x] 1.2 Implement match setup, burning torches, turning back, rolling and moving in `src/rules`; verify with unit tests for every scenario of those requirements, including jumps, a taken last space and a full trail
- [x] 1.3 Implement digging, returning to the cabin and the end of an expedition; verify with unit tests for taking, dropping, the last turn and being caught
- [x] 1.4 Implement burial with its order choice, stashes, closing the trail and the next starter; verify with unit tests for stashes of at most three, carried stashes staying together, and burial skipped after the last expedition
- [x] 1.5 Implement scoring, ties, skipping, removing players and ending by the host; verify with unit tests for each scenario
- [x] 1.6 Add a test that plays random legal matches with 2–6 players; verify that all 32 gold pieces are accounted for after every action and that finished matches have three expeditions

## 2. Public view and server part

- [x] 2.1 Build the public view and the numbered event log; verify with a test that plays whole matches and finds no unrevealed value in any view
- [x] 2.2 Implement `GameServer` with action and choice schemas, looks, notices, skipping, removal and the `kaamos-dice` test hook; verify with server tests for looks, refused choices, stale and repeated commands, and a restart in the middle of a match
- [x] 2.3 Add the optional pace of computer players to the kit's contract and stop `apps/server` and `compose.yaml` from always setting it; verify with tests for the game's pace, the default, the deployment setting and an empty setting, and update the README's row for `TAKAHUONE_COMPUTER_DELAY_MS`
- [x] 2.4 Add computer players that decide from the public view; verify with tests that they finish matches of 2–6 seats and choose the same when only hidden values differ

## 3. Web part

- [x] 3.1 Add the game card, logo, favicon, join page, Finnish rules and strings, and register the game in both game lists; verify that the front page offers it and a room opens
- [x] 3.2 Add the lobby with character choice and computer players, styled under `.kaamoskuume`; verify in the browser at desktop and phone sizes
- [x] 3.3 Build the table: winding trail, cabin, torch gauge, players' loads and scores, and the choices for each phase; verify in the browser that only legal choices are offered
- [x] 3.4 Play new log events as dice, walking, taking, wolves and expedition results, with reduced motion; verify in the browser that a second player sees another player's roll and the expedition's results
- [x] 3.5 Add the burial choice and the final standings with rematch; verify in the browser by playing a match to its end
- [x] 3.6 Add the synthesized sounds behind the shared volume setting; verify that they stop when sound is off
- [x] 3.7 Show the advice before rolling: step range, reachable spaces, turns home and the late warning, sharing its estimates with the computer players; verify with unit tests and in the browser tests
- [x] 3.8 Replace the drawn placeholders with the painted art from `games/kaamoskuume/docs/visual-brief.md`; verify on desktop and phone that text stays readable on it and that the gold levels differ by shape at their smallest size
- [x] 3.9 Show what a load costs, the throw as a sum, the stashes while burying, and levels as dots; verify with unit tests and in the browser tests
- [x] 3.10 Add achievements to the final standings; verify with unit tests for sole leaders, shared deeds and unfinished matches
- [x] 3.11 Turn the trail into a landscape with a following camera, zoom, dragging, an overview and light that follows the torches; verify with unit tests for the camera and the light and with a browser test for zooming
- [x] 3.12 Put the painted landscape from `games/kaamoskuume/docs/visual-brief-board.md` in place; verify in day, dusk and night light on desktop and phone
- [x] 3.13 Replace the synthesized sounds with the recordings the user picks from `games/kaamoskuume/docs/audio-variants`; verify their volumes and the sound setting
- [x] 3.14 Show the prospectors' comments as speech bubbles on the trail, with more lines for gold, and give the final standings the full width; verify with unit tests, in the browser tests and on desktop and phone
- [x] 3.15 Let the first gold be free, add the beanie and the snowshoes for the later expeditions, and grow the trail and the torches with the group; verify with unit tests, including a match saved under the old rules, and by simulating matches against the computer players
- [x] 3.16 Put the gear and the held torch from `games/kaamoskuume/docs/visual-brief-gear.md` on the prospectors; verify on desktop and phone, also with six players
- [x] 3.17 Let the torches of a turn go out one by one at its start, and warn when few are left; verify on desktop and phone and that reduced motion skips it
- [x] 3.18 Add quick rules and a tutorial to the kit as optional parts of a game, and give Kaamoskuume its lessons; verify with unit tests for the order of lessons, in the browser tests and on desktop and phone

## 4. Browser tests and deployment

- [x] 4.1 Add Playwright scenarios for a match against computers, two players taking turns with forced dice, the wolves and a phone screen without sideways scrolling; verify that they pass
- [x] 4.2 Add the game to `Dockerfile`, `ops/smoke-image.sh` and the README's list and adding-a-game steps; verify that every place that names the other two games names this one too

## 5. Integration

- [x] 5.1 Run `npm run check` and `npm run test:e2e`; verify that all three games' tests pass
- [x] 5.2 Play a whole match against computer players in the browser; verify that there are no console errors and that the screenshots show a readable table on desktop and phone

## Workflow follow-up

- Playtest with the group on a call, with three or more people, and decide whether the game stays.
- Archive the change in the pull request that implements it.
