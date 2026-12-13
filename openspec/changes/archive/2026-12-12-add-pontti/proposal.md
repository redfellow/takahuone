# Proposal

## Why

Pöntti, who likes beer, beer, beer and sometimes sports, joins the game characters. Every existing character stays, so Pöntti is added as a sixteenth.

## What Changes

- Portrait 16 is Pöntti, a cartoon of him laughing with a big pint raised on a sunny ski-lodge terrace, in a black, white and neon-yellow ski suit with pink-mirrored sports glasses.
- The picker shows sixteen numbered choices; Pöntti is last, so no existing slot number changes and no saved data moves.
- Joining players may be given Pöntti like any other free character.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: sixteen character portraits instead of fifteen, including Pöntti.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` gains `pontti` at the end; the `set-avatar` bound follows its length.
- `apps/web/src/ui.tsx`: `HEAD_CROPS` gains Pöntti's crop.
- `apps/web/public/coasters/portraits/pontti.jpg` is added.
- `tests/e2e/game.spec.ts`: the portrait test checks `pontti` as choice 16.
