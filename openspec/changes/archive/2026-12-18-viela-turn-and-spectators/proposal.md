## Why

Players of Vielä yhdet do not see who is watching, and it is hard to tell at a glance whose turn it is. The turn panel names the player in ordinary text, and on phones without their coaster.

## What Changes

- The turn panel opens with a band in the colour of the player in turn, gold on their own screen. Phones show the player's coaster in it.
- The band counts how many times the turn has gone round the table.
- The card of the player in turn takes their colour, a gold ring and the tag "Vuorossa".
- Connected spectators are listed beside the players. Phones also show their coasters on the board's empty corner.

- A pairing box that offers either of two sums shows them as two tiles with a clear but quiet "tai" between them. The boxes of waiting players no longer lift under their pointer.
- **Varattu pöytä**: the taxi is never refused. Banking on a round with a rival's coaster puts the player's own coaster one round lower.

## Capabilities

### Modified Capabilities

- `viela/game-modes`: what Varattu pöytä does.
- `viela/visual-presentation`: how the player in turn stands out, spectators in sight, and "tai" between two picks.

## Impact

The rules and the web part of Vielä yhdet: `games/viela/src`. The server already sends the members and their looks to everyone.
