# Proposal

## Why

Zoolie joins the game characters. Every existing character stays, so Zoolie is added as a seventeenth.

## What Changes

- Portrait 17 is Zoolie, "sad but true": a glum, bearded man a few beers in, holding a half-empty pint by a sticker- and graffiti-covered bar wall. The wall's stickers and tags are invented and carry no real names or logos.
- The picker shows seventeen numbered choices; Zoolie is last, so no existing slot number changes and no saved data moves.
- Joining players may be given Zoolie like any other free character.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: seventeen character portraits instead of sixteen, including Zoolie.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` gains `zoolie` at the end; the `set-avatar` bound follows its length.
- `apps/web/src/ui.tsx`: `HEAD_CROPS` gains Zoolie's crop.
- `apps/web/public/coasters/portraits/zoolie.jpg` is added.
- `tests/e2e/game.spec.ts`: the portrait test checks `zoolie` as choice 17.
