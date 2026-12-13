# Proposal

## Why

Jansu, a corgi in a racing helmet on a red tricycle ("they see me rollin'"), joins the game characters. Every existing character stays, so Jansu is added as a fifteenth.

## What Changes

- Portrait 15 is Jansu, a cartoon corgi in a striped helmet, red headphones, gloves and scarf on a red trike.
- The picker shows fifteen numbered choices; Jansu is last, so no existing slot number changes and no saved data moves.
- Joining players may be given Jansu like any other free character.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: fifteen character portraits instead of fourteen, including Jansu.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` gains `jansu` at the end; the `set-avatar` bound follows its length.
- `apps/web/src/ui.tsx`: `HEAD_CROPS` gains Jansu's crop.
- `apps/web/public/coasters/portraits/jansu.jpg` is added.
- `tests/e2e/game.spec.ts`: the portrait test checks `jansu` as choice 15.
