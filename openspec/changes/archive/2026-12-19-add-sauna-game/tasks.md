# Tasks

## 1. Rules and server

- [x] 1.1 Create the `games/sauna` workspace package and implement the deck, claims, challenges, the pause, last cards, the end and scoring; verify with unit tests for each scenario
- [x] 1.2 Implement skipping, removal and ending by the host; verify with unit tests
- [x] 1.3 Build the view for each person; verify with tests that hidden cards are not in any view and that a lie looks like the truth
- [x] 1.4 Add computer players that decide from that view; verify that they finish matches in both modes with 2–6 seats and choose the same when only hidden cards differ
- [x] 1.5 Choose how many cards can be drawn by simulating matches; record the results in design.md
- [x] 1.6 Add the optional waiting moment of computer players to the kit; verify with tests for a wait that grows and for predictions
- [x] 1.7 Implement `GameServer` with looks, the length and notices; verify with server tests for the pause, stale and repeated commands, a restart and spectators

## 2. Web part

- [x] 2.1 Add the game's card, join page, rules, strings, drawings and sounds; verify that the front page offers the game
- [x] 2.2 Add the lobby with characters, the length and computer players; verify in the browser on desktop and phone
- [x] 2.3 Build the table, the claim picker, challenges, answers to a last card and the final standings; verify in the browser on desktop and phone

## 3. Integration

- [x] 3.1 Add the game to both lists, `Dockerfile`, `ops/smoke-image.sh` and the README; include it in the shared browser tests
- [x] 3.2 Add browser tests for a short match on desktop and phone, the pause and a challenge, a last card and computer players; verify that they pass
- [x] 3.3 Run `npm run check` and the browser tests of every project; verify that they pass
