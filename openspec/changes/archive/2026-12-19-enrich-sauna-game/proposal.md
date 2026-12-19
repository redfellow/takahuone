# Proposal

## Why

The first play test of the sauna game was fun, but the player had to ask how it works and whether two identical cards are normal. Being caught is the best moment of the game and passed too quickly, and a match ended with nothing but a table of points.

## What Changes

- The shared tutorial guides newcomers through their first match, also about identical and wild cards. The rules tell how many copies there are of each card.
- A challenged card is turned over slowly, and the verdict comes after it, with steam and sound.
- The final standings give humorous achievements, as in Örkkipokka and Kaamoskuume.
- Computer players lie a little more often and remember the cards that challenges have shown.

Out of scope: styles of play for computer players, painted art and recorded sounds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sauna/visual-presentation`: the reveal, the tutorial and the achievements.
- `sauna/game-rules`: what may be told about lies once a match has ended.
- `sauna/computer-players`: computers use the cards that challenges have shown.

## Impact

Only `games/sauna` changes. Saved matches gain an optional tally for each seat, and matches saved without one can be finished.
