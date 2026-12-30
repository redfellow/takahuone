# Proposal

## Why

The group wants another bluffing card game that feels different from Örkkipokka. There one player offers a card to one other. Here every claim must beat the last one, the pile grows, and anyone at the table may doubt it at any moment, which suits a loud video call.

## What Changes

- A new game for 2–6 players with the working title **Saunapeli** and the id `sauna`. Players throw cards face down on the stove and claim a scent and a number of ladles. Claims rise within a scent, and lying is allowed.
- Anyone may challenge the top card by naming what is wrong with it: the number or the scent. Only that is checked. The winner takes the pile as points, and the loser draws two cards and starts over.
- Emptying the hand without being caught earns a golden ladle. A second one wins at once. Otherwise the match ends with the third ladle or when the firewood, which is the draw deck, runs out, and points decide.
- A short pause after each card, so that a quick next player does not shut the others out.
- Two lengths in the lobby: the full deck and a smaller one.
- Computer players that decide only from what a person in their seat could see.
- Simple drawings of our own, each in a file of its own, and synthesized sounds.
- The kit lets a game make its computer players wait for a given moment. Without it, a computer whose turn falls in the pause would be refused and would never try again.

Out of scope:
- The final name, which the group picks.
- Rule variants, a tutorial during the match, achievements, recorded sounds and painted art.

## Capabilities

### New Capabilities

- `sauna/game-rules`: the cards, claims, challenges, the pause, last cards, the end and the scoring, and what happens when a player is skipped or removed.
- `sauna/computer-players`: what computer players may know and how they play.
- `sauna/player-looks`: each player's colour and character.
- `sauna/visual-presentation`: what the table shows, on desktop and phone.

### Modified Capabilities

- `game-hosting`: a game may make its computer players wait for a moment of its own choosing.
- `game-picker`: the front page shows the games in two columns, because four no longer fit in one row.

## Impact

- New `games/sauna` workspace package. `package-lock.json` gains the workspace link.
- `packages/kit`: one optional function in the server contract, and its use in the timer of computer players.
- Both lists of games, `Dockerfile`, `ops/smoke-image.sh` and the README name the new game. The shared browser tests that go through every game include it.
- The front page's styles change from one row of games to two columns.
- No new dependencies, and no change to stored rooms.
