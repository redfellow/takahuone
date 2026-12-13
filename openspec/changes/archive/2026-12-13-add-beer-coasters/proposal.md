# Proposal

## Why

Real bar coasters usually carry a beer brand, so the group wants three coasters that nod to Finnish beers they drink: Karhu, Olvi and Aura. They must be affectionate parodies with changed names and redrawn emblems, not copies of the real logos. Sandels's portrait is also too close to the portrait on Olvi's Sandels beer label, so he is repainted as an original colonel who still evokes it. And several character coasters were cropped too tightly, showing too little of the character.

## What Changes

- Three new coasters, 19–21: Karva (a shaggy gold bear head on black), Olot (chunky white lettering on gold, with a small brewer badge) and Laura (a red wordmark on a black and gold band, under a crowned tankard crest in a laurel wreath). Each shows its emblem and its single parody wordmark; no other real marks, slogans or percentages.
- These three are the only coasters with lettering in their art. The interface still shows no character names.
- Sandels is repainted. The 1808 colonel keeps his epaulettes, beer mug, bicorne and engraved look, but has a different face and hair and a light colour wash, so he no longer copies the label portrait.
- The picker shows twenty-one numbered choices. The new coasters come last, so no existing slot number changes and no saved data moves.
- Coaster crops are widened or recentred for Härvääjä, Kiltti, Lurkki, Murre, Viilaaja, Nippeli, Pamppu, Kisse, Tuhtikki and Zoolie. Tilasto's painting is repainted zoomed out, so his coaster can show more of him.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-identity`: twenty-one character portraits instead of eighteen, including three parody beer coasters that carry a wordmark.

## Impact

- `packages/protocol/src/index.ts`: `GENTLEMEN` gains `karva`, `olot` and `laura` at the end.
- `apps/web/src/portraits.ts`: `HEAD_CROPS` gains the three new crops and the adjusted ones; `npm run portraits` recuts the heads.
- `apps/web/public/coasters/portraits/`: adds `karva.jpg`, `olot.jpg` and `laura.jpg`, and replaces `sandels.jpg` and `tilasto.jpg`. `apps/web/public/coasters/heads/`: the recut heads.
- `tests/e2e/game.spec.ts`: the portrait test checks the new coasters as choices 19–21.
- `docs/visual-brief.md` and `README.md`: note the parody beer coasters, and that they imply no affiliation with any brewery.
