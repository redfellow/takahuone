# Proposal

## Why

Tuhtikki joins the coaster characters. Kiekko, a generic character painted without a reference, gives up his slot so the picker keeps fourteen portraits.

## What Changes

- Portrait 12 becomes Tuhtikki, painted in a candle-lit booth with a pint, in the same painted style as the other portraits.
- Kiekko's portrait and head crop are removed.
- Portraits are stored by their slot number, so a player or saved room that had portrait 12 now shows Tuhtikki; no data changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: the list of fourteen characters names Tuhtikki instead of Kiekko.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` slot 12 is `tuhtikki`.
- `apps/web/src/ui.tsx`: `HEAD_CROPS` has Tuhtikki's crop instead of Kiekko's.
- `apps/web/public/coasters/portraits/`: `tuhtikki.jpg` replaces `kiekko.jpg`.
- `tests/e2e/game.spec.ts`: the portrait test checks `tuhtikki`.
