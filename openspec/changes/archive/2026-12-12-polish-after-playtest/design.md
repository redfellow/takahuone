# Design

## Context

See proposal.md for the playtest findings. What the code does today:

- **Board fit.** On desktop, `effects/layout.ts` sizes `--round-height` so the board and turn panel end at the window's bottom. A `ResizeObserver` on the turn panel refits whenever its height changes. The panel is a different height for "Tilaa kalja", for the options and for "Vielä yhdet!"/"Taksi!", so the rounds resize every turn. Each lane's beer height is `--beer × (--round-height + 2px)`, so every beer column moves with them.
- **Winning.** `packages/game` checks for a win only inside the taxi action.
- **Portrait.** The portrait lives on `member.look.gentleman` and is set by the `set-avatar` lobby command, guarded by "seated and in the lobby". A drink fits the same pattern.
- **Beer colour.** The beer is a fixed amber gradient in `.pub__beer`, with a cream foam in `::before`.
- **Spill and throw.** The pass-out spill is timed in `Table.tsx` (`SPILL_MS` plus the pop-up). A roll event that arrives meanwhile starts its throw at once, so the two overlap.
- **Recap.** It renders as `.recap` in the side column at match end.
- **Ambience.** `effects/audio.ts` schedules one murmur take every 50–110 s.

## Goals / Non-Goals

**Goals:**
- The board's size depends only on the window, never on the turn's phase.
- An instant win reuses the taxi's banking and claiming, so the turn log, the recap and the payoffs stay consistent.
- The performance work starts from measurements, not guesses.

**Non-Goals:**
- No redesign of the turn panel beyond a fixed height and centred buttons.
- No per-player beer textures or animated drinks; the drink sets only colours.
- No change to the dice renderer, which was tuned with the user in `add-game-feel` task 3.5.

## Decisions

### 1. Instant win in `choose`, by running the taxi
After `choose` moves the pints, count the seat's regular pubs plus its pints on unclaimed last rounds. If that is three or more, run the same code as a taxi, which claims the pubs, sweeps rivals' coasters and ends the match as "won".
- *Alternative:* a separate win path. Rejected: it would duplicate claiming and could leave the log without the claimed pubs.

### 2. Fixed turn-panel height
The turn panel gets a fixed block size: the tallest of its states at the current width, set in CSS per breakpoint. The tallest state is the options grid with its maximum of six options, which occupies at most two rows on desktop and three on phones. Content is centred vertically inside it.
- `useBoardFit` then measures a panel that no longer changes, so `--round-height` changes only on window resize.
- The phone path, which sets `--controls-height`, stays as it is, but now reads a constant.
- *Alternative:* freeze `--round-height` during a match. Rejected: a window resize mid-match must still fit.

### 3. Centred buttons
`.turn-controls__actions` centres its content, and the status line stays at the left. On phones the two buttons share one centred row.

### 4. Unplayable pairs
`.option__pair--unused` goes from opacity 0.5 to about 0.3 for the dice, and its sum switches to a lighter muted colour. Contrast stays at or above 3:1 against the beer mat, so the pair stays readable.

### 5. Claimed lane and owner label
- Coasters in a pub whose `regularOf` is set are filtered out of the lane rendering; the pinned sign coaster and the shutter are untouched.
- The owner label becomes two blocks, "Kantapaikka:" and the name. The name uses `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`, with the full name in `title` and the accessible text.

### 6. Throw waits for the spill
Table events are already handled in order. When a roll event arrives while a spill is showing, its throw is scheduled at the spill's end time instead of now. Options stay unarmed until that throw lands, as they do today.
- *Alternative:* cut the spill short. Rejected: the spill is the payoff of the previous turn.

### 7. Recap placement
`.table--ended` adds a `recap` grid area under `board` and `controls`, spanning both columns. On phones it follows in the single column. The recap rows use an auto-fit grid, so players sit side by side on wide screens.

### 8. Drinks
- **Protocol:** `DRINKS = ["lager", "tumma", "punainen", "siideri", "lonkero", "stout", "gin", "vodka", "viski"] as const`, `look.drink`, and a `{ kind: "set-drink", drink }` command.
- **Server:** the drink is set only for a seated member in the lobby, otherwise refused with "Valitse juoma istumalla pöytään aulassa.". Duplicates are allowed. Older stored rooms without `drink` read as "lager".
- **Web:** a drink picker of nine swatches beside the portrait picker, labelled with Finnish names from `strings.fi.ts`. The table sets `--beer-light`, `--beer-dark`, `--foam` and `--foam-height` on the board from the active player's drink. `.pub__beer` uses those variables.
- **Spirits:** Vodka (a clear silver), Gin (the same clear, with a lemon wheel floating at the surface) and Viski (amber) have no head: a 2 px bright surface line replaces the 7 px foam, so the level still reads on the dark lanes and spirits look different from beers of a similar colour.
- *Why fixed drinks:* colours that can be hand-checked for contrast against the lanes and coasters. A free colour picker could make the beer invisible on the dark lanes.

### 9. Bar sounds
- The single murmur buffer is replaced by three groups, `clink`, `can` and `pour`, of two or three takes each.
- A scheduler plays one random take every 30–80 s, through the existing ducking gain and tipsiness low-pass.
- Codex makes the takes from an updated `docs/sound-brief.md` (self-made or CC0, sources in `SOURCES.md`). Until they arrive, missing files are skipped, as now.

### 10. Performance pass: measure first
- Record Chrome performance traces of a throw, a pint move with beer, a taxi and a blackout on a lively board, with 4× CPU throttling as a phone stand-in.
- Fix what the traces show. The likely suspects:
  - filters and `box-shadow` animated on signs and the vignette;
  - the table sway, which transforms the whole board subtree;
  - layout reads during animations;
  - many simultaneous Web Animations on non-composited properties.
- Each fix keeps the same look: composited transforms and opacity, `will-change` only while animating, and decorative loops paused during throws.
- *Stepping (`steps()`) is used only for decorative idle loops*, such as a neon flicker, where a low frame rate is part of the look. Movement stays continuous: stepped movement reads as stutter, which is what the user wants gone.

### Performance findings (task 7.1, 12.12.2026)
Measured in Chrome via Playwright on the Vite dev server: a watching player's screen, a board with beer in three lanes, a lit sign and the tipsy sway, frame lengths from `requestAnimationFrame` and causes from long-animation-frame entries, at 4× CPU throttling and unthrottled.

| Phase | Before, 4×: frames over 33 ms / over 50 ms | After, 4× | After, unthrottled |
| --- | --- | --- | --- |
| Throw | 6 / 1 (worst 150 ms) | 1 / 1 | 0 / 0 (worst 16.8 ms) |
| Pint move | 4 / 0 | 1 / 1 | 0 / 0 |
| Taxi | 5 / 3 | 2 / 2 | 1 / 0 |
| Blackout | 21 / 3 | 7 / 3 | 0 / 0 |

- **Cause 1, the stutter players saw:** the session's 250 ms clock re-rendered the whole table four times a second, about 45 ms of React work per tick at 4×, through every animation. Fix: the clock ticks only during the lobby countdown, and the skip-turn button uses one timer per turn.
- **Cause 2:** the blackout's blur and drop-shadow were repainted every frame. Fix: `will-change: transform, filter` on the tilting parts, only while the blackout runs.
- **Remaining:** one long frame when a new game state arrives, the table's re-render. A CPU profile shows it is mostly React's development-only `jsxDEV`; the game's own code takes a few milliseconds. The production build drops that overhead. No further memoisation was added for it.
- Filters and shadows on the signs, the sway transform and layout reads did not show up as causes.

## Risks / Trade-offs

- [A fixed panel height leaves empty space in short states] → Centre the content vertically, and keep the panel's height to the true maximum per breakpoint, not more.
- [An instant win removes a last "press Taksi" beat that some players may enjoy] → The crowning payoff plays immediately instead, so the moment is not lost.
- [Delaying a throw behind a spill makes the roller wait up to about 2 s on other screens] → Only viewers who are still showing a spill wait. The roller's own screen already shows the spill first.
- [Codex's sound takes may come late] → Missing files are silent, so the code can land first.

## Migration Plan

- Stored rooms gain `look.drink` lazily: a missing value reads as "lager", so no data migration is needed.
- No protocol version bump: the new command is additive, and older clients never send it.
