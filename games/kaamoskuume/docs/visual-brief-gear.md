# Kaamoskuume: the prospectors' gear

Each player is a round coaster with a photo-like portrait in it, standing on the trail (see `docs/art-variants/gear/reference-table.png`, made by the app). The expeditions now bring gear: a **pipa** (a knitted beanie) for the second expedition, and **lumikengät** (snowshoes) as well for the third. The torch should also look as if the character holds it.

The app lays these pictures over the coaster. Paint them in the realistic, painterly style of `public/art/torch.webp`, `gold-2.webp` and `cabin.webp`.

## How they are seen

- **Small.** The coaster is 50–80 px wide on the screen, and the gear is smaller still. Big clear shapes, strong silhouettes, no fine patterns. Judge everything at 60 px and at 40 px.
- **On snow and at night.** The same picture is shown on white snow and on dark blue ground. It needs a darker edge of its own (no drawn outline, no halo, no glow).
- **Even, neutral light.** No cast shadow, no ground, no snow patch.
- **Any character.** The portraits are people of all kinds, a dog and a goblin. Nothing that shows skin or a face.

## Files, into `docs/art-variants/gear/`

| File | Size | Content |
| --- | --- | --- |
| `pipa.webp` | 480 × 360, transparent, under 40 KB | A thick, home-knitted wool beanie with a folded brim and a big pompom, seen from the front, upright. It is pulled onto the top of a round coaster: the brim is as wide as the picture and its **lower edge curves like the top of a circle about 560 px across**, higher in the middle than at the ends, so that it hugs the coaster's rim. Deep red with an off-white brim and pompom. |
| `lumikengat.webp` | 520 × 260, transparent, under 40 KB | A pair of old wooden snowshoes with rawhide webbing and leather bindings, seen from the front and slightly above, side by side, toes pointing a little outwards. They are under the coaster like feet: a low, wide group, symmetrical, centred, filling the width. The webbing is coarse: a few thick strands. |
| `torch-held.webp` | 240 × 480, transparent, under 40 KB | The torch of `public/art/torch.webp` (same flame, same rope-wrapped handle, upright, centred), now gripped in the middle of its handle by a thick grey-brown wool mitten seen from the front, thumb across the handle. A short cuff leaves the picture at the **left** edge, towards the coaster. No arm, no skin. |
| `torch-held-out.webp` | 240 × 480, transparent, under 40 KB | The same, burnt out: like `public/art/torch-out.webp`, with a blackened head. Mitten, handle and their places exactly the same, so that the two can be swapped without anything jumping. |

No text, letters, digits or logos.

## Check before you hand over

- Compose a test picture: the portrait `public/heads/pontti.jpg` cropped to a circle 152 px wide with a 6 px white rim, the pipa on top, the snowshoes below, the torch at its right edge. Once on `#e9eff7` and once on `#26345f`. Look at it at full size and at half size. Save it as `test.png`.
- Real alpha, sizes and weights with a tool. Nothing cut off at the edges except the cuff.
- Add the prompts to `docs/art-variants/gear/SOURCES.md`.

Change nothing else in the repository, and do not commit.
