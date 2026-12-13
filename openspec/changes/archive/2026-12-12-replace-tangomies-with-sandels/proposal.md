# Proposal

## Why

Colonel Sandels, the well-fed hero of the Finnish War, joins the coaster characters. Tangomies, a generic character painted without a reference, gives up his slot so the picker keeps its numbering.

## What Changes

- Portrait 13 becomes Sandels: an original caricature of the historical colonel in the cream, black-ink and gold look of an old engraving, with a tankard. It carries no brand, label or lettering.
- Tangomies's portrait and head crop are removed.
- Portraits are stored by their slot number, so a player or saved room that had portrait 13 now shows Sandels; no data changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: the list of characters names Sandels instead of Tangomies.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` slot 13 is `sandels`.
- `apps/web/src/ui.tsx`: `HEAD_CROPS` has Sandels's crop instead of Tangomies's.
- `apps/web/public/coasters/portraits/`: `sandels.jpg` replaces `tangomies.jpg`.
- `tests/e2e/game.spec.ts`: the portrait test checks `sandels`.
