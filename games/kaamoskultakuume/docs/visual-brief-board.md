# Kaamoskultakuume: the landscape, second round

**This replaces the earlier version of this file. Do not paint the top-down tiles (`a-hollow`, `b-log-slice`, `c-pan`); if some are done, leave them.**

The scenes are approved and stay: the realistic, painterly main style of `public/art/hero.webp`, `lobby.webp`, `wolves.webp`, `home-safe.webp`. The flat board goes away. In its place the game gets a **landscape seen from the side**, like a side-scrolling game: the cabin at the left, the trail running right into the wild. The camera moves along it and zooms, the layers slide at different speeds, and the app itself turns day into night and lets each digger's torch light the snow around them.

## The most important rule: paint neutral daylight

The app multiplies a colour over the picture: white at noon, pink at dusk, deep blue at night, warm pools around the torches. So every layer and object except the skies is painted in **soft, even, overcast daylight**: no moonlight, no aurora colours, no torch glow, no strong cast shadows, no vignette. Snow is near white (about `#e9eff7`) with pale blue shade, never dark blue. Realistic, with visible but soft brushwork; never sharpened.

## View

Eye level slightly above the ground, looking across the trail: the ground is seen at a low angle (about 25°). Round things on the snow are flat ellipses, about twice as wide as high.

## Files, into `docs/art-variants/landscape/`

| File | Size | Content |
| --- | --- | --- |
| `sky-day.webp`, `sky-dusk.webp`, `sky-night.webp` | 2400 × 900, opaque, under 200 KB each | Only sky, no land. Day: pale winter blue with thin high cloud. Dusk: low pink, orange and violet. Night: deep blue, stars, a green aurora. The lower third fades into a plain hazy horizon. The three are cross-faded, so keep the cloud shapes calm. |
| `fells.webp` | 2400 × 500, transparent above the ridge, under 160 KB | Distant, low, round snowy fells, hazy. Joins seamlessly left to right. |
| `forest.webp` | 2400 × 600, transparent above the trees, under 260 KB | A dense, distant belt of snowy spruces and pines on gently rolling snow. Uneven tree tops. Seamless left to right. The bottom edge is plain snow. |
| `snow.webp` | 1024 × 1024, opaque, under 200 KB | Snow ground seen at the low angle: soft, long, gentle drifts. Very calm. Seamless in both directions. |
| `pine-1.webp`, `pine-2.webp`, `pine-3.webp` | 500 × 900, transparent, under 110 KB each | Single snowy trees: a tall spruce, a crooked old pine, a dead grey snag. They stand on the bottom edge. |
| `rock.webp`, `bush.webp` | 500 × 300, transparent, under 60 KB | A snow-capped boulder; frosty dwarf birch. They stand on the bottom edge. |
| `cabin.webp` | 1200 × 800, transparent, under 180 KB | The shabby log cabin of the hero painting, seen from the side, in daylight. Windows dark amber but not glowing outwards (the app adds the light). Standing on the bottom edge. |
| `hollow.webp` | 400 × 200, transparent, under 30 KB | A trodden, shallow hollow in the snow, an ellipse that fades softly into transparency at its rim. |
| `pit.webp` | 400 × 200, transparent, under 30 KB | The same, dug empty: a dark hole with loose snow and a little earth around it. |
| `gold-1.webp` … `gold-4.webp` | 400 × 320, transparent, under 40 KB each | Gold as it lies on the snow, seen from the same low angle, standing on the bottom edge, centred. **1** a small scatter of pale flakes and crumbs, **2** one rounded yellow nugget, **3** a clump of three orange-gold nuggets, **4** one huge craggy red-gold boulder. Real gold, not geometric plates. Told apart at 40 px by shape and amount, in greyscale too. |
| `stash.webp` | 400 × 320, transparent, under 40 KB | A worn leather sack, half open, with mixed gold spilling out. |
| `torch-stand.webp` | 160 × 400, transparent, under 25 KB | A burning torch stuck in the snow. The flame may be bright; no glow around it. |

The "never" list of `visual-brief.md` applies: no text, letters or digits, no people.

## Check before you hand over

- Compose one test picture: sky-day, fells, forest, a snow ground, the cabin, eight hollows in a row with the gold and a pit, and a few trees. Look at it, then multiply it with `#3a4a86` and look again: nothing may look cut out, haloed or differently lit.
- The four gold levels at 40 px in greyscale. Seams of the seamless files. Sizes, weights and alpha with a tool.
- Add `SOURCES.md`.

Order of work: gold, stash, hollow, pit, snow, cabin, forest, fells, skies, trees, the rest.
