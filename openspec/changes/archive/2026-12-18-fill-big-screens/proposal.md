## Why

Kaamoskuume's table stopped at 1472 px, so an ordinary laptop window had empty bands on both sides, and on a big screen everything stayed small. Vielä yhdet filled the window, but its texts, pairings and side panel stayed small on a big screen. Örkkipokka already grows with the window.

## What Changes

- Kaamoskuume's table uses the whole window. The landscape takes the space that the torches, the side panel and the turn leave, and keeps its height from turn to turn.
- A long list of prospectors scrolls beside the landscape instead of making the page longer.
- A phone held sideways shows the turn beside the landscape.
- Kaamoskuume and Vielä yhdet grow on big screens by the same factor as Örkkipokka, up to 1.4 times. The factor is in the kit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `kaamoskuume/visual-presentation`: the table fills the window and grows with it, also on a phone held sideways.
- `viela/visual-presentation`: the table grows on big screens.

## Impact

`packages/kit/src/web` (the shared factor and how positions are measured inside a zoomed table), and the styles and measuring code of Kaamoskuume, Vielä yhdet and Örkkipokka.
