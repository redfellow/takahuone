# Proposal

## Why

Kisse, a cat, joins the coaster characters. Grillari, a generic character painted without a reference, gives up his slot so the picker keeps fourteen portraits.

## What Changes

- Portrait 11 becomes Kisse, a long-haired tuxedo cat painted lounging at home on a grey sofa, in the same painted style as the other portraits.
- Grillari's portrait and head crop are removed.
- Portraits are stored by their slot number, so a player or saved room that had portrait 11 now shows Kisse; no data changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: the list of fourteen characters names Kisse instead of Grillari.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` slot 11 is `kisse`.
- `apps/web/src/ui.tsx`: `HEAD_CROPS` has Kisse's crop instead of Grillari's.
- `apps/web/public/coasters/portraits/`: `kisse.jpg` replaces `grillari.jpg`.
- `tests/e2e/game.spec.ts`: the portrait test checks `kisse`.
