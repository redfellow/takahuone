# Vielä yhdet: visual brief for Codex

You are making the graphics and visual style for **Vielä yhdet** ("one more beer"). It is a browser dice game for 2–6 friends, played over a video call. The game is a Tampere pub crawl in the push-your-luck genre of Can't Stop.

The game already works with placeholder styling: [`games/viela/src/web/style.css`](../src/web/style.css). Your job is the look. Do not change game logic, markup structure or text.

## Tone

- **Setting:** a night out in Tampere, in the warm glow of a bar. Worn wooden bar tops, brass taps, beer foam, amber light, condensation on glass, slightly sticky pub carpet. Red-brick Tampere industrial-era pubs fit too.
- **Mood:** loud, funny and a little shabby. It should feel affectionate, not glossy-corporate. Think a hand-painted pub sign, not a casino.
- **Not this:** no imitation of Can't Stop's board, colours or mountain climbers. No real pub logos; the pub names are plain text only. No brand beers or alcohol brands, except the three parody beer coasters (Karva, Olot and Laura): each nods to a Finnish beer with a changed name and a redrawn emblem, and carries only its one parody wordmark.
- **Language:** all text in the UI is Finnish and comes from [`strings.fi.ts`](../src/web/strings.fi.ts). Do not bake any text into images, except the logo wordmark.

## What is on screen

Look at the placeholder screenshots in this folder:

- `lobby-desktop.png`
- `table-active-desktop.png`
- `table-spectating-desktop.png`
- `table-phone.png`

| Thing | Meaning | Markup hook |
| --- | --- | --- |
| **Board** | 11 pubs side by side, numbered 2–12, each with its name from a fixed list of Tampere pubs | `.board` |
| **Pub column** | A pub with 3, 5, 7, 9, 11, 13, 11, 9, 7, 5, 3 rounds (2 through 12). The top round is the last call. | `.pub`, `.pub--<number>`, `.pub__sign`, `.pub__number`, `.pub__name`, `.pub__rounds`, `.pub__round`, `.pub__round--last` |
| **Regular pub** (*kantapaikka*) | A pub claimed by a player for the rest of the match. It must look clearly closed, or owned, in that player's colour. | `.pub--regular` (uses `--player-colour`), `.pub__regular` |
| **Coaster** (*lasinalunen*) | A player's permanent marker: a beer coaster in the player's colour carrying their gentleman portrait. Several can share one round. | `.coaster`, `.coaster--small` / `--large`, `.coaster__gentleman`, custom property `--player-colour` |
| **Pint** (*tuoppi*) | The active player's temporary marker this turn; there are at most 3. It must be clearly different from a coaster. | `.pint`; `.pint--preview` while the player hovers an option |
| **Preview** | The pubs an option would advance | `.pub--preview` |
| **Dice** | Four six-sided dice. They tumble when rolled, unless reduced motion is on. | `.dice`, `.dice--rolling`, `.die`, `.die--1` … `.die--6` (currently Unicode ⚀–⚅) |
| **Turn controls** | "Tilaa kalja" (roll), option buttons, "Vielä yhdet!" (roll again) and "Taksi!" (bank). Sticky at the bottom on phones. | `.turn-controls`, `.option`, `.button--primary`, `.button--taxi` |
| **Player panels** | Coaster, name and regular-pub count; the active player is highlighted | `.player-panel`, `--active`, `--winner`, `--removed` |
| **Outcome moments** | Short overlays, about 2.6 s | `.outcome--passed-out` ("Sammuit!", you passed out), `.outcome--taxi`, `.outcome--regular` (new regular pub), `.outcome--skipped`, `.outcome--king` ("Kapakkakuningas", the persistent winner panel) |
| **Landing hero** | An empty art slot beside the title | `.art-slot--hero` |

## Hard constraints

- **Width:** must work from 360 px phone portrait up to desktop, with no horizontal scrolling. On a phone each pub column is about 30 px wide and a round about 16 px tall. Coasters there are about 12 px, so a coaster must read by colour and silhouette at that size.
- **Colour plus gentleman:** players are told apart by `--player-colour` (eight colours in `games/viela/src/protocol.ts`, `PLAYER_COLOURS`) and by one of eight gentleman portraits. You may retune the eight colours for the new palette. Keep them distinguishable from each other, and readable for red-green colour-blind players next to their gentlemen.
- **Gentleman portraits:** every coaster prints the head from the gentleman's card painting in `games/viela/public/coasters/portraits/{harvaaja,kiltti,tilasto,murre,lurkki,viilaaja,nippeli,pamppu}.jpg` (480 × 672, from the Herrasmiespokeri theme), cropped by `HEAD_CROPS` in `apps/web/src/ui.tsx`. Frame them as a coaster: a round or rounded-square cardboard coaster with a printed rim in the player colour. Do not redraw the gentlemen, and do not show their names to players.
- **Contrast:** text contrast must be at least WCAG AA on its background.
- **Motion:** respect `prefers-reduced-motion` and `.app--reduced`; animations must have a no-motion fallback.
- **Code style:** keep the BEM class names. You may add `__element` and `--modifier` classes in CSS, but ask before changing TSX markup. Keep CSS custom properties at `:root`. Tabs for indentation, double quotes.

## Deliverables

Put the assets under `games/viela/public/art/`. SVG is preferred; use PNG or WebP only for painterly pieces.

| File | Use |
| --- | --- |
| `art/logo.svg` | "VIELÄ YHDET" wordmark for the top bar (`.logo`), about 32 px tall |
| `art/favicon.svg` | Replaces `public/favicon.svg` |
| `art/coaster-frame.svg` | Coaster frame drawn around `.coaster__gentleman`, tinted with `--player-colour` (`currentColor` or a mask) |
| `art/pint.svg` | Pint marker; must read at 10–16 px |
| `art/die-1.svg` … `art/die-6.svg` | Dice faces, optional; CSS-drawn dice are fine too |
| `art/pub-sign.svg` | Optional sign or awning background for `.pub__sign`, stretched to the column width |
| `art/bar-top.webp` | Page or table background texture, tileable, under 150 KB |
| `art/hero.webp` | Landing hero illustration for `.art-slot--hero`, under 500 KB |
| `art/outcome-*.svg` | Optional decorations for passed-out, taxi, regular pub and king moments |
| `games/viela/src/web/style.css` | Your stylesheet, replacing the placeholder one, with the same class hooks |

Optionally, add a webfont through CSS `@font-face` with a licence that allows self-hosting; put its files in `art/fonts/`.

## Game-feel hooks (add-game-feel)

The table now has more pieces you can restyle. Their markup lives in `Table.tsx` and `effects/`; their placeholder styles are in the "Game feel" and "Illan tilastot" sections at the end of `style.css`. Keep the class names and the custom properties; restyle freely.

| Hook | What it is |
| --- | --- |
| `.tray`, `.tray--leaving`, `.tray__canvas`, `.tray__die`, `.tray__die--suspense`, `.tray__shadow` | The thrown dice over the board; `--die` sets their size. WebGL draws them on `.tray__canvas` (colours and light are in `effects/dice-gl.ts`); `.tray__die` boxes mark where they rest |
| `.tray--css`, `.cube`, `.cube__face`, `.cube__face--1` … `--6`, `.cube__core` | The CSS 3D fallback without WebGL2. Each face also carries `.die--N`, so it shows `art/die-N.svg` |
| `.die-flyer` | A die flying from the board into an option |
| `.options--throwing` | Options waiting for their dice; their `.die` elements are hidden |
| `.pub__beer` | Beer filling a lane up to the active pint; `--beer` is the pint's round, its `::before` is the foam |
| `.pub__bell` | The brass bell in each last round, swung by script; currently an inline SVG |
| `.pub--lit` | The sign of a pub holding the active pint |
| `.pub__shutter` | The rolled-down shutter over a regular pub, in `--player-colour` |
| `.pub__pin` | The owner's coaster pinned to a regular pub's sign; `::after` is the pin |
| `.pub__flip`, `.coaster--flying` | A taxi's pint flipping into a coaster; a rival's coaster spinning off a claimed pub |
| `.board__light`, `.board__sweep` | The taxi light passing over the board |
| `.table--tipsy`, `--tipsy` (0–1), `--vignette` | Tipsiness: the board sway and the `.table::after` vignette |
| `.table--blackout` | The passing-out blackout: `.table--blackout::before` is the black fade |
| `.player-panel--spotlight`, `.caps`, `.cap`, `.cap--0` … `--3` | Crowning: the winner's spotlight and the bottle caps (`--cap` is the cap colour) |
| `.guides`, `.guides__line` | Guide lines from the pointed option to its pubs |
| `.option` | Options are now beer mats |
| `.log` | "Illan kulku" is a chalkboard in `--chalk` lettering; keep its text at WCAG AA |
| `.recap`, `.recap__note`, `.recap__rows`, `.recap__row`, `.recap__row--removed`, `.recap__name`, `.recap__title`, `.recap__title--floor`, `.recap__title--rolls`, `.recap__figures` | "Illan tilastot" at the end of a match |
| `.topbar__sound`, `.topbar__sound--off`, `.sound-settings`, `.sound-settings__volume` | The sound toggle and volume |
| `art/favicon-turn.svg` | The favicon shown while it is the player's turn in a background tab |

Assets you may add or replace: a bell, a shutter texture, bottle caps, a chalkboard frame and texture, a beer-mat print for `.option`, and the turn favicon. The display face (`--display`, Alfa Slab One) and the chalk face (`--chalk`, Caveat) are self-hosted from `@fontsource` packages; swap them only for OFL faces with ä, ö and å.

## How to check your work

```sh
npm run dev           # http://127.0.0.1:5174, create a room, open a second browser profile to join
npm run check         # must stay green
```

To force dice while developing, start with `TAKAHUONE_TEST_DICE=1 npm run dev` and post to `/api/test/dice` with a body like `{"roomId":"…","dice":[1,1,1,1]}`.

Deliver on a branch named `codex/visuals`, or in the working tree, as agreed in the relay thread. Claude integrates your work, checks it against the presentation spec at `openspec/specs/visual-presentation/spec.md`, and fine-tunes it.
