# Proposal

## Why

Takahuone's games so far ask how far one dares to go or whether a friend lies. A game where everyone sees something that one player does not, and that player has to work it out from how the others behave, is new to the table and made for a video call. A browser can also do what the table cannot: hide the right card from the right person, count for everyone and serve a different menu every night.

## What Changes

- A new game with the working title **Snägäri** for 2–6 players. Sellers at a late-night grill in Tampere sell food that the kitchen may not have. Each has a kitchen card that only the others can see.
- On their turn a player takes the next order, choosing one of its two foods, or rings the bell. If some food has been oversold, the previous seller is scolded; otherwise the caller is. Scoldings grow from 1 upwards, and the evening ends when someone has seven points.
- Three gulls: drawn, they turn an earlier order around; in the kitchen, they eat certain orders or sleep.
- Twelve foods in four groups of rarity. Each match serves one of each group.
- Waiting players may guess secretly whether too much has been sold. It scores nothing but earns an award.
- Customers are the group's characters who are not playing and six new night owls: a taxi driver, a bouncer, a student, a bride-to-be, a night bus driver and a granny.
- The front page shows the games in two columns, because four no longer fit in one row.
- Computer players on two levels, a tutorial, quick rules, awards and synthesized sounds.

Out of scope:
- Final art. The pictures are simple drawings that can be replaced file by file.
- The final name. Only the working title is used.
- Rule variants, such as a longer evening or more gulls.

## Capabilities

### New Capabilities

- `snagari/game-rules`: cards, turns, the bell, gulls, scoring, hidden cards, guesses, skipping and leaving.
- `snagari/computer-players`: what computer sellers may know and how they decide.
- `snagari/player-looks`: each player's colour and character.
- `snagari/visual-presentation`: what the table shows on desktop and phone.

### Modified Capabilities

- `game-picker`: the games stand in two columns instead of one row.

## Impact

- New `games/snagari` workspace package. `package-lock.json` gains the workspace link.
- `apps/server/src/games.ts`, `apps/web/src/games.ts`, `Dockerfile`, `ops/smoke-image.sh`, the README and the hub's browser tests list the game.
- No change to the kit, no new dependencies and no change to stored rooms.
