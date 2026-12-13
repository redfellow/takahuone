# Design

## Context

See `proposal.md` for the motivation and the specs in this change for the requirements.

How the table works now:

- `apps/web/src/Table.tsx` (354 lines) derives every effect from changes between successive room views:
  - pint hops run in a layout effect keyed on the confirmed move;
  - the pass-out spill keeps the last pints in local state while they fall (`SPILL_MS`), and the outcome pop-up waits for them;
  - the options ignore clicks for `OPTIONS_ARM_MS` after a roll.
- Animation is plain CSS keyframes plus the Web Animations API, and reduced motion is checked by `motionReduced()`.
- Preferences persist through `usePreference` in `Session.tsx` (for example `viela:reduced`).
- The match view already carries everything the effects need:
  - `turn.rolls` (roll count and dice of this turn), `turn.pints` and `pubs[].regularOf`;
  - `log`, which holds up to 200 `TurnLogEntry` records with every roll, chosen pubs, end reason and claimed pubs.
- The web app already imports `@viela/game`.
- No sound or font assets exist yet, and there are no animation dependencies.

## Goals / Non-Goals

**Goals:**
- One place that turns view changes into named table events, so sound and visuals stay in sync and refresh-safe.
- Keep the time to a choosable option under about 1.5 s on an ordinary roll.
- Every effect has a reduced-motion path and costs little on mid-range phones: animate only transform and opacity, and use blur only during the blackout.
- Split `Table.tsx` so that effects live in their own modules.

**Non-Goals:**
- No physics engine and no WebGL.
- No background music, only ambience.
- No change to the server or protocol.
- No display of odds to players. The pass-out chance only drives suspense.
- No per-event sound choices beyond on/off and volume.

## Decisions

### 1. A table event layer derived from view changes
- A `useTableEvents(game)` hook compares the previous and next match and emits typed events: `roll` (with risk), `move` (pubs and steps), `rollAgain`, `taxi`, `passOut`, `claim` (pub, rivals' coasters), `crown`, `turnStart`.
- Sound, haptics and visual effects subscribe to these events. Existing logic moves onto them: pint hops, the spill, and the outcome pop-up.
- Events fire only for changes seen after the first render. A refreshed page or a spectator who joins mid-match sees the settled state and hears nothing, which matches the existing "refreshed table" scenario.
- *Alternative considered:* server-sent event messages. Rejected because they need protocol changes, and replaying them on reconnect is harder than diffing views.

### 2. A presentation timeline that gates the options
- A roll's presentation has phases: throw (about 1 s, plus about 1 s for the last die when risky), then dice flying into the options (about 300 ms).
- `OPTIONS_ARM_MS` becomes "armed when the dice have arrived". This keeps the double-click guard and satisfies "Dice join their options".
- With reduced motion, the options are armed after the existing short delay.

### 3. Pass-out risk as a pure rules helper
- `passOutChance(match): number` in `packages/game` enumerates the 1,296 ordered rolls through `legalOptions` against the current pints and regular pubs, and returns the share with no legal move. It is cheap enough to run on every roll.
- The web app compares the result with a constant threshold of 0.2.
- The risk is computed from the view before the roll arrives (rolling does not change the pints). The delay therefore cannot reveal the result.
- Unit-tested in `game.test.ts`: zero on an empty board, and the known value for three pints in 2, 3 and 12.

### 4. Sound through the Web Audio API, without a library
- One lazily created `AudioContext`, resumed on the first `pointerdown` or `keydown`.
- Each effect has two or three short takes. Each play picks a take and detunes it by ±3 % (`playbackRate`) to satisfy "Varied repeats". Dice landings are scheduled 40–90 ms apart.
- An isolated pub murmur plays at intervals of 50–110 seconds through a gain node and a low-pass filter. The room is quiet between cues:
  - its gain ducks for outcome moments;
  - its cutoff follows tipsiness, which gives the "muffled" effect.
- Files are MP3 (universal decoding), mono at 96 kbps, about 450 KB in total, under `apps/web/public/audio/`. Codex makes them from `docs/sound-brief.md`, self-made or CC0, and records each file's source and licence in `apps/web/public/audio/SOURCES.md`. A missing file is skipped silently, so the code works before the files arrive.
- Preferences: `viela:sound` (default on) and `viela:volume` (default 0.6). Defaults are moderate because players are usually on a video call.
- Haptics: `navigator.vibrate` when available, only on the active player's device and only with sound on.
- *Alternatives considered:* Howler.js, which adds a dependency for features Web Audio already has. `HTMLAudioElement`, which has latency and no ducking or filtering.

### 5. WebGL dice, with CSS 3D cubes as the fallback
- The dice are drawn on one shared WebGL2 canvas inside the `.tray` overlay on the board (`effects/dice-gl.ts`):
  - a rounded cube mesh, made by pushing a face grid out from an inner box;
  - pips drawn in the fragment shader, so they stay sharp at any size;
  - diffuse and specular light from the bar light, and a soft shadow under each die that spreads as the die rises.
- The canvas and its shaders are made once, shortly after the table opens, so the first throw never waits for them.
- One seeded plan per throw (`planThrow` in `effects/dice.tsx`) drives both renderers. It has three independent layers:
  - a glide from off the board edge that slows to friction;
  - a fall and two bounces with gravity-like easing;
  - one continuous spin that follows the direction of travel and slows into the rolled face.
- The first die thrown travels furthest, so no paths cross. Viewers can differ in their paths; only the settled faces matter. A Vitest check confirms that settled poses show the rolled faces.
- The throw plays at 0.9 of its first tuning's speed, which read best in a playtest.
- Without WebGL2, the same plan animates six-faced CSS cubes with solid cores using Web Animations.
- To fly into the options, the tray keeps an invisible box where each die rests. The option pairs render their dice hidden, the code measures both, and a 2D die flies from the board into each pair (FLIP). Then the option dice are revealed.
- *Why not CSS 3D alone:* six flat planes cannot form a rounded, lit cube. Their corners left gaps, the faces looked like stacked tiles, and the many 3D layers made the first second of a throw stutter.
- *Alternative considered:* three.js. Not added, because the hand-written renderer is about 300 lines and needs no new dependency. Physics (cannon-es) was rejected because throws would have to be pre-simulated to land on the server's faces.

### 6. `motion` for springs and shared-element moves only
- Add `motion` for the coaster that slides from the active player's panel into the turn panel: a measured FLIP move settled by a `motion` spring.
- The beer slosh is a CSS transition with an overshooting curve, and the shutter rolls down as a Web Animations clip with a bounce, so neither needs `motion`.
- Existing pint hops and the spill stay as they are on the Web Animations API.
- The lobby→table switch is left as it is; a view transition there is not part of this change.
- *Alternative considered:* hand-written FLIP and CSS `linear()` springs throughout. Workable, but the shared coaster move is error-prone by hand.

### 7. Board pieces in CSS, driven by custom properties
- **Beer:** a `.pub__beer` element per lane, with height from `--beer` (the pint's round). Its overshooting height transition starts with the pint hop, so the beer and the pint arrive together. The foam is a pseudo-element, and the bubbles are a static dotted gradient.
- **Last-call bell:** a `.pub__bell` mark in each last round that swings and shimmers on reaching the round.
- **Shutter:** a `.pub__shutter` element in `--player-colour` that rolls down with a bouncing clip when a pub is claimed, after the rivals' coasters have flown off.
- **Pinned coaster:** a coaster moved onto `.pub__sign`.
- **Sign glow:** `.pub--lit` while the active player's pint is in the pub.
- These need small markup additions in `Table.tsx` for beer, shutter and bell. The visual brief is updated with the new hooks.

### 8. Tipsiness as one number
- `--tipsy` on `.table` goes from 0 to 1: 0 on the first two rolls, then 0.25, 0.5, 0.75 and 1 from the sixth roll on.
- The CSS sway keyframes scale with it, up to about 1.2° rotation and 3 px drift. The vignette opacity scales with it too. The board and sign lighting pause their animations while the dice are on the tray.
- The audio low-pass cutoff reads the same value.
- With reduced motion, the sway is off and the vignette is a static tint.

### 9. Outcome effects
- **Blackout:** after the spill, a `.table--blackout` class runs one keyframe sequence:
  - a tilt;
  - a filter `blur(2px)` plus an offset `drop-shadow` copy for double vision;
  - a black overlay fade under the pop-up;
  - a two-blink reveal.
  It fits inside the existing 2.6 s outcome window, which satisfies the "within three seconds" requirement.
- **Taxi:** the pints flip (rotateY) into a coaster face one after another, 90 ms apart. A diagonal light gradient sweeps across the board.
- **Claim:** rival coasters disappear from the next view. As with the spill, the previous view's coasters are kept as ghosts and animated off the board with spin, and then the shutter closes.
- **Crown:** a spotlight radial gradient sits on the winner's panel, and about 30 DOM bottle caps burst out using the Web Animations API. No confetti library.

### 10. Turn handoff in the background tab
- When `turnStart` concerns the viewer's own seat and `document.visibilityState` is "hidden":
  - the title becomes the Finnish "your turn" string from `strings.fi.ts`;
  - the favicon swaps to `art/favicon-turn.svg`.
- Both are restored on `visibilitychange`.

### 11. Fonts and surfaces
- Display face: Alfa Slab One (OFL), for signs, headings and outcome titles.
- Chalk face: Caveat (OFL), for the log.
- Both come from the `@fontsource/alfa-slab-one` and `@fontsource/caveat` packages (OFL, licence files included). Vite bundles their Latin-subset WOFF2 files into the app, so the game's own server serves them, with `font-display: swap`.
- The body text stays on the system font for legibility.
- The chalkboard uses a dark green-black surface so that the chalk text meets AA contrast.
- **Option guide lines:** one SVG overlay over the table draws a curved path from the focused or pointed option to each target pub sign. It is recomputed on hover, focus and resize.

### 12. Layout fixes
- **Pub names:** `overflow-wrap: normal`, `word-break: keep-all` and `hyphens: manual`. Narrow pub signs on phones get soft-hyphen points that `strings.fi.ts` marks, instead of automatic hyphenation.
- **Phone:** a ResizeObserver writes the turn panel's height to `--controls-height`. On phones the board's rounds shrink against `100dvh - header - --controls-height`, so no round sits under the panel.
- **Desktop:** the table grid becomes `minmax(0, 1fr) auto` rows. `--round-height` comes from the measured board height instead of the fixed `100dvh - 30rem` guess.

### 13. Assets and division of labour
- Codex produces the visual assets under `apps/web/public/art/`: bell, shutter texture, bottle caps, chalkboard, beer-mat face and turn favicon. The brief in `docs/visual-brief.md` is extended for them.
- Codex produces the sounds from `docs/sound-brief.md`.
- Claude integrates the assets, the code and the tests.

## Risks / Trade-offs

- **The longer roll presentation slows play** → about 1.3 s on an ordinary roll and +1 s only on risky rolls. The roll for a player whose motion is reduced keeps today's speed.
- **The e2e suite depends on option timing** → most existing specs run their contexts with `reducedMotion: "reduce"`. New specs cover the full-motion timing explicitly.
- **Sound bleeds into a video call or startles players** → defaults are moderate, the ambience is quiet, the mute toggle is one click in the header, and nothing plays before a gesture.
- **Sway and blur cause discomfort or cost frame rate on phones** → small amplitudes, blur only during the 1–2 s blackout, transform and opacity elsewhere, and everything off under reduced motion.
- **Spectators who join mid-animation see a jump** → by design, events fire only for changes after the first render, and the settled state is always correct.
- **The recap is truncated by `LOG_LIMIT` (200 turns)** → the recap says when it covers only the latest turns. Matches rarely reach that length.
- **`Table.tsx` grows unmanageable** → the effects move into `apps/web/src/effects/` modules as part of the first task.

## Migration Plan

This change is client-only and adds assets. Deploy as usual, and roll back by reverting. The new preference keys need no migration: missing keys use their defaults.

## Open Questions

- Which exact takes to use for each sound, chosen by ear during implementation.
- The Finnish wording of the recap titles and the background-tab title, settled when the strings are written.
