# Kaamoskultakuume: art brief for Codex

You are painting the artwork for **Kaamoskultakuume** (a working title, roughly "polar-night gold fever"). It is a push-your-luck browser game for 2–6 friends on a video call. The game is finished and playable, but its pictures are a few plain SVG shapes. Replace them with beautiful, hand-painted artwork.

Codex paints the files listed below. Claude fits them into the markup and the stylesheet. **Write only inside `games/kaamoskultakuume/public/art/`.** Do not change code, styles, texts, `public/heads/` or other games, and do not delete the existing SVG files: the game uses them until the paintings are in. Do not commit.

## The game

Broke gold prospectors share one shabby log cabin and one bundle of 25 torches in the polar night of Lapland. They wade out along a snowy trail, dig up gold, and try to get back before the torches go out and the wolves come. The more gold you carry, the slower you wade and the faster everyone's light runs out. Three expeditions, most gold wins.

## Look

- **Painterly.** Rich gouache or oil illustration with visible brushwork, real light and real texture. Not vector, not flat, not glossy 3D render, not photo.
- **Light tells the story.** Cold blues and violets of the kaamos, green aurora, blue-white snow, against small pools of warm amber: torches, the cabin window, gold.
- **Mood.** Funny, shabby and a little threatening. Affectionate Finnish backwoods comedy, not epic fantasy. Worn logs, patched roof, old shovels and pans, snowshoes, a smoking stove pipe, dead pines, low round fells (no Alpine peaks).
- **One family.** The app already has painted scenes: `games/viela/public/art/hero.webp` and the front page (`docs/visual-brief/front-page.jpg`). Kaamoskultakuume should look like the same painter went north. Paint `hero.webp` first and use it as the reference for everything else.
- **Interface colours** already in use: night `#0c1530`, panel `#16223f`, gold accent `#ffc45c`, home green `#7fdcb8`, snow `#dbe8f7`.

## Never

- No text, letters, numbers, logos or signatures in any picture. The game's name may change, and all text is drawn by the app.
- No people from, or resembling, the Kummeli films or their actors. Prospectors in scenes are anonymous: seen from behind, hooded, or as silhouettes.
- Nothing copied from the board game Deep Sea Adventure: no submarine, divers or its tokens.
- No blood or injured people or animals. The wolves chase; they do not maul.

## Current screens

In `games/kaamoskultakuume/docs/visual-brief/`: `join-desktop.jpg`, `lobby-desktop.jpg`, `table-desktop.jpg`, `table-phone.jpg`, `wolves-desktop.jpg`, `results-desktop.jpg`, `standings-desktop.jpg`, `front-page.jpg`. The present SVG files are in `games/kaamoskultakuume/public/art/`, and the gold is drawn in `games/kaamoskultakuume/src/web/Nugget.tsx`.

## Files

WebP throughout. Scenes fill the whole frame. Objects have a truly transparent background (a real alpha channel, clean edges, no halo, no checkerboard, no baked ground shadow) and fill most of their frame.

### Scenes

| File | Size | What and where |
| --- | --- | --- |
| `hero.webp` | 2400 × 1350, under 500 KB | Join page background. The cabin with a glowing window at the right, trail of footprints leading into a dark pine forest, fells, aurora, one or two pairs of yellow eyes among the trees. The left half stays dark and calm: the title, text and name form lie over it. |
| `hero-phone.webp` | 1080 × 1920, under 350 KB | The same scene composed upright. Cabin in the lowest quarter; the upper three quarters calm enough for text. |
| `lobby.webp` | 2400 × 1350, under 500 KB | Inside the cabin, behind the lobby's panels: log walls, hot stove, bunks, wet mittens drying, pans and shovels, a bundle of torches, snow at the window. Dim and low in contrast overall; the stove glow at one edge. |
| `night.webp` | 2400 × 1350, under 350 KB | Behind the game table: night sky, aurora, treeline far below. Very quiet and dark, because panels with text cover most of it. |
| `trail.webp` | 1600 × 1200, under 350 KB | The ground under the trail, seen straight from above: wind-packed moonlit snow with soft drifts, a few twigs, ski and paw tracks near the edges. Light blue-white, low contrast, no focal point, no path and no holes (the app draws them). It is cropped freely to wide and tall shapes. |
| `wolves.webp` | 1920 × 1080, under 450 KB | Full-screen moment when the torches go out: a pack bursting out of the dark towards the viewer, eyes and teeth in the last ember light, flying snow. Main heads in the upper two thirds; the lower third fades to near black for the text. It must survive a phone's portrait crop of the middle. |
| `victory.webp` | 1600 × 600, under 300 KB | Banner above the final standings: a heap of gold on the cabin's table, or a lone hooded prospector raising a pan of gold at the first light of dawn. The left half calm and dark for the winner's name. |
| `home-safe.webp`, `gold-buried.webp` | 1600 × 600, under 300 KB each | Banners above the results of an expedition: snowy boots and gold on the cabin's doorstep when someone brought gold home, a dropped pan among paw prints when nobody did. The left half calm and dark for the heading. |
| `card.webp` | 512 × 512, under 60 KB | Small picture on the front page, shown at about 40 px beside a pint and a goblin head. One bold, simple idea: the snowy cabin with a glowing window and a gold nugget in front. |

### Objects

| File | Size | What and where |
| --- | --- | --- |
| `gold-1.webp` … `gold-4.webp` | 384 × 384, under 40 KB each | Gold on the trail, shown at 24–70 px. Each level keeps its own outline, because players tell levels apart by shape as well as colour: **1** a triangular pinch of pale flakes, **2** a squarish yellow nugget, **3** a pentagonal orange-gold lump, **4** a hexagonal red-gold boulder, the richest. The outline must be unmistakable at 24 px. Keep the middle 45 % fairly even and light: the app prints a dark digit there. |
| `space.webp` | 384 × 384, under 40 KB | A round, trodden mound of snow from above. Gold or a player's portrait lies on it. Light, with a soft blue rim so that it stands out from `trail.webp`. |
| `pit.webp` | 384 × 384, under 40 KB | The same mound dug empty: a dark hole with loose snow and earth around it. Same outline as `space.webp`, clearly different at 50 px. |
| `cabin.webp` | 900 × 450, under 90 KB | The cabin at the start of the trail, shown at 120–230 px wide. Snowy roof, glowing window, door, stove pipe. Standing on the bottom edge of the frame. Players' round portraits cover its lower left. |
| `torch.webp`, `torch-out.webp` | 128 × 256, under 15 KB each | One burning torch and the same torch burnt out with a wisp of smoke. 25 stand in a row at about 13 × 26 px, so the flame must be a big, simple shape. Identical framing. |
| `die-1.webp`, `die-2.webp`, `die-3.webp` | 256 × 256, under 25 KB each | The face of a worn die carved from reindeer antler, seen straight on, rounded square, with one, two or three burnt-in pips. The pips are the only marks. Same die, same light. |
| `favicon.png` | 128 × 128, under 20 KB | A burning torch on a dark blue rounded square. Must read at 16 px. |

## Check before you hand over

- Look at every object at its real size on both a light snow and a dark blue background.
- Put `gold-1` … `gold-4` side by side at 24 px, also in greyscale: the four outlines must differ.
- Confirm sizes, file weights and real transparency with a tool, not by eye.
- Write `games/kaamoskultakuume/public/art/SOURCES.md`: one line per file on how it was made and the prompt used.

Claude then fits the files in, checks them on desktop and phone, and comes back in this thread with any corrections.
