# Tasks

## 1. Kit server

- [ ] 1.1 Add the `set-game` command with its host, lobby and hosted-game checks, and test each refusal
- [ ] 1.2 Clear ready marks and the countdown, remove unsupported computer players and excess seats with a notice, and test with a fake game that seats four
- [ ] 1.3 Create or restore the game's lobby state and give looks to those without one, and test there and back, a newcomer in between, a person who left, and a restart in the middle
- [ ] 1.4 Put the game in the ready key and in choices that skip the revision check, and test a late ready and a late drink choice
- [ ] 1.5 Keep a room alive for history from any of its games, and test the last disconnect after a change

## 2. Kit web

- [ ] 2.1 Add "Vaihda peliä" to the lobby frame for the host, with the confirmation when it removes anyone, and verify with a browser test that others do not see it
- [ ] 2.2 Swap games without reconnecting, including the loading and failure states, and verify with a browser test of two players that the socket stays connected
- [ ] 2.3 Get the control's styling for both games from Codex, and verify it at desktop and phone sizes

## 3. Integration

- [ ] 3.1 Add a browser test that plays Vielä yhdet, returns to the lobby, changes to roachlike, plays, and changes back, and verify that looks and mode are unchanged
- [ ] 3.2 Run `npm run check` and `npm run test:e2e`, and verify that both pass
- [ ] 3.3 Describe adding a new game in the README, and verify it by adding and removing a trivial game by those steps

## Workflow follow-up

- Archive the change in the pull request that implements it.
