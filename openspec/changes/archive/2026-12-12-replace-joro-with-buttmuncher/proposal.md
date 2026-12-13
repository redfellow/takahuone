# Proposal

## Why

Buttmuncher, a French bulldog, joins the coaster characters, taking Jörö's slot so the picker keeps fourteen portraits.

## What Changes

- Portrait 10 becomes Buttmuncher, painted splooted on a chesterfield with his head turned to the viewer, in the same painted style as the other portraits.
- Jörö's portrait and head crop are removed.
- Portraits are stored by their slot number, so a player or saved room that had portrait 10 now shows Buttmuncher; no data changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: the list of fourteen characters names Buttmuncher instead of Jörö.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` slot 10 is `buttmuncher`.
- `apps/web/src/ui.tsx`: `HEAD_CROPS` has Buttmuncher's crop instead of Jörö's.
- `apps/web/public/coasters/portraits/`: `buttmuncher.jpg` replaces `joro.jpg`.
- `tests/e2e/game.spec.ts`: the portrait test checks `buttmuncher`.
