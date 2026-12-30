# Proposal

## Why

A review of the sauna game's interface found that its best moment, a challenge, looked like one more information box, and that the table gave the verdict away in the hands, points and turn before the card had turned. The countdown "Epäilyaikaa 3 s" read as if challenging ended with it, although it only holds back the next card. The previous verdict stayed on screen over a new claim, and the stove, the claim and the challenge buttons stood far apart.

## What Changes

- A challenge is staged on the stove: who doubts what, the claimed card beside the real one, the turn, the verdict, and then who takes and draws. Whatever would give the verdict away waits for the card.
- The challenge that ends a match is looked at before the standings.
- The countdown says that the next player has to wait, and after it the table says that the card can still be doubted.
- A new claim takes the place of the previous verdict, which shrinks to one line.
- The stove, the claim, the challenge buttons and the countdown stand together in the middle of the table.

Out of scope: the review's other suggestions, such as cards flying between players, new sounds and changes to the lobby.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sauna/visual-presentation`: the table at a glance, the choices during the pause and the reveal.

## Impact

Only the browser part of `games/sauna` changes. Rules, saved matches and the messages between server and browser stay as they are.
