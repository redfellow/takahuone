# Proposal

## Why

Matrixx joins the game characters. Every existing character stays, so Matrixx is added as an eighteenth.

## What Changes

- Portrait 18 is Matrixx, a rock-styled crafter with copper-red curls, glitter and big leather earrings, knitting something colourful on needles, with no brands or lettering.
- The picker shows eighteen numbered choices; Matrixx is last, so no existing slot number changes and no saved data moves.
- Joining players may be given Matrixx like any other free character.
- Zoolie, Buttmuncher and Tuhtikki are repainted slightly more cartoonish, with the same heads and crops, and Tilasto's coaster crop widens and drops so his chin shows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: eighteen character portraits instead of seventeen, including Matrixx.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` gains `matrixx` at the end.
- `apps/web/src/portraits.ts`: `HEAD_CROPS` gains Matrixx's crop; `npm run portraits` cuts her head.
- `apps/web/public/coasters/portraits/matrixx.jpg` and `apps/web/public/coasters/heads/matrixx.jpg` are added.
- `apps/web/public/coasters/{portraits,heads}/` gain the Zoolie, Buttmuncher and Tuhtikki repaints and Tilasto's recut head.
- `tests/e2e/game.spec.ts`: the portrait test checks `matrixx` as choice 18.
