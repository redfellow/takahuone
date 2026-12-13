# Tasks

## 1. Foundations

- [x] 1.1 Add a pure `tableEvents(previous, next)` function in `apps/web/src/effects/events.ts` that returns `roll`, `move`, `rollAgain`, `taxi`, `passOut`, `claim`, `crown` and `turnStart` events from two match views, plus a `useTableEvents` hook that emits them only after the first render; verify with Vitest cases for each event, for a double move and for a first render that emits nothing.
- [x] 1.2 Move the existing pint hop, spill and outcome timing in `Table.tsx` onto the event hook and into `apps/web/src/effects/` modules, with no visible change; verify `npm run check` and the existing `npm run test:e2e` pass unchanged.
- [x] 1.3 Run the e2e contexts that do not test motion with `reducedMotion: "reduce"`, keeping full motion in the specs that assert animation; verify `npm run test:e2e` passes.
- [x] 1.4 Add the `motion` dependency to `apps/web` and verify `npm ci` and `npm run check` succeed.

## 2. Layout fixes

- [x] 2.1 Keep pub names from breaking mid-word in option buttons and on signs (`word-break: keep-all`, `hyphens: manual`, soft-hyphen points marked in `strings.fi.ts` for narrow phone signs); verify with a Playwright check at 1024 px that "Salhojankadun Pub" wraps only between its words.
- [x] 2.2 Measure the turn panel into `--controls-height` and size the phone board against it; verify with a Playwright check at 375×812 with options open that the bottom round of every pub is visible above the panel.
- [x] 2.3 Derive the desktop round height from the measured board space so that at most 32 px stays empty below the turn controls; verify with a Playwright check at 1280×800 and keep the existing tall-window and no-scroll test green.

## 3. Thrown dice and suspense

- [x] 3.1 Add `passOutChance(match)` to `packages/game` and verify Vitest cases: zero for an empty board and the expected share for three pints in 2, 3 and 12.
- [x] 3.2 Build the CSS 3D dice tray over the board, with seeded throw keyframes that settle on the server's faces, and show settled dice at once under reduced motion; verify in the browser for a player and a spectator, and with a Playwright check that the settled faces match forced dice.
- [x] 3.3 Fly each settled die into its option pairs (FLIP) and arm the options only when the dice have arrived, keeping the double-click guard; verify that the existing double-click e2e test passes and a new full-motion test sees options armed only after arrival.
- [x] 3.4 Extend the last die's tumble by about one second when `passOutChance` is at least 0.2, regardless of the result; verify with a Playwright test using forced dice that a risky roll with a legal move and a risky pass-out both show the longer tumble, and a safe first roll does not.
- [x] 3.5 Redraw the thrown dice as lit, rounded WebGL dice on one prepared canvas, keeping the CSS cubes as the fallback, and slow the throw to 0.9 speed after a lab session with the user; verify with a Vitest check that settled poses show the rolled faces, the full-motion Playwright test, and the user's approval in the dice lab.

## 4. Board pieces

- [x] 4.1 Add beer fill with foam to lanes holding the active pint, rising with a spring slosh in step with the pint hop and draining on taxi or spill; verify in the browser and with a Playwright check that the beer's height tracks the pint's round.
- [x] 4.2 Add the last-call bell mark and its swing-and-shimmer on reaching a last round; verify with forced dice that reaching the top of pub 2 runs the bell animation once, and that none runs under reduced motion.
- [x] 4.3 Add the owner-coloured regular-pub shutter with the owner's coaster pinned to the sign, rolling down on claim; verify by extending the existing regular-pub e2e test to check the shutter and pinned coaster for players and a spectator.
- [x] 4.4 Light the pub sign while the active player's pint is in it; verify with a Playwright check that the sign class follows the pint through placing, taxi and spill.

## 5. Tipsiness and blackout

- [x] 5.1 Set `--tipsy` from the turn's roll count (0 on the first two rolls, then 0.25, 0.5, 0.75 and 1 from the sixth roll on) and scale the board sway and vignette with it, with no sway under reduced motion; verify with a Playwright check of the value over four rolls and its reset on the next turn.
- [x] 5.2 Run the blackout sequence (tilt, double vision, blur, fade to black, blink back) after the spill and within the outcome window; verify that the pass-out e2e test still sees "Sammuit!" for both players, and that the effect ends within three seconds and is skipped under reduced motion.

## 6. Payoffs and turn handoff

- [x] 6.1 Flip pints into coasters one after another under a taxi-light sweep; verify in the browser and with a Playwright check that the flips run on taxi with motion on and not under reduced motion.
- [x] 6.2 Keep rival coasters as ghosts and spin them off the board before the shutter closes on a claim; verify with forced dice in an e2e test where a rival had coasters in the claimed pub.
- [x] 6.3 Add the crowning spotlight on the winner's panel and the bottle-cap burst; verify by extending the Kapakkakuningas e2e test to check both for every viewer.
- [x] 6.4 Slide the new active player's coaster into the turn panel, and flag the title and favicon (`art/favicon-turn.svg`, title from `strings.fi.ts`) while the viewer's own turn begins in a hidden tab; verify with a Playwright test that emulates a hidden tab and checks that both are restored on return.

## 7. Lettering and surfaces

- [x] 7.1 Self-host Alfa Slab One and Caveat from the `@fontsource` packages (OFL) and use them for signs, headings, outcome titles and the log; verify that the network panel shows the fonts served from the game server and that ä, ö and å render.
- [x] 7.2 Style "Illan kulku" as a chalkboard; verify that its text meets WCAG AA contrast with a computed-colour check.
- [x] 7.3 Make the option buttons beer mats that lift and tilt on pointer or focus, and draw guide lines from the focused option to its pub signs; verify with a Playwright check that hovering "7 ja 6" draws two guide lines ending at Plevna and Telakka.
- [x] 7.4 Extend `docs/visual-brief.md` with the new hooks and assets (bell, shutter, bottle caps, chalkboard, beer mat, turn favicon) for Codex; verify that every new class introduced in groups 3–7 is listed.

## 8. Sound and haptics

- [x] 8.1 Add an audio module on the Web Audio API that unlocks on the first gesture, picks and detunes takes, staggers dice landings, and schedules occasional murmurs with ducking and a tipsiness low-pass; verify with Vitest on the take and detune selection, and in the browser that nothing plays before a gesture and no console errors appear when audio is refused.
- [x] 8.2 Have Codex make the MP3 takes listed in `docs/sound-brief.md` under `apps/web/public/audio/` (self-made or CC0), recording each source and licence in `SOURCES.md`; verify that every file in the brief exists, that the effects have two or more takes (one each for the fanfare and the ambience), and that the folder stays near 450 KB.
- [x] 8.3 Wire sounds to table events, following the motion timeline and collapsing to the result moment under reduced motion; verify in the browser with two players and a spectator, including two clinks on a double and one under reduced motion.
- [x] 8.4 Add the header sound toggle and the volume control next to "Vähennä animaatioita", persisted as `viela:sound` and `viela:volume`, with Finnish strings; verify with a Playwright test that the toggle survives a reload.
- [x] 8.5 Vibrate the active player's device on landing dice and on passing out when vibration is supported and sound is on; verify with a Playwright test that stubs `navigator.vibrate` and checks the two patterns.

## 9. Night recap

- [x] 9.1 Add a pure recap function over the match log (regular pubs, pass-outs, banked rounds, most rolls in a turn, titles with ties, truncation flag); verify with Vitest cases, including the spec's short-night example, ties, no pass-outs and a truncated log.
- [x] 9.2 Show "Illan tilastot" with Finnish strings beside the outcome for every kind of match end; verify by extending the Kapakkakuningas and "Lopeta peli" e2e tests to check the recap for players, a spectator and after a reload.

## 10. Integration

- [x] 10.1 Play a full two-player match in two browser contexts plus a spectator, at desktop and 375×812, with motion on and with reduced motion; verify that no console errors appear, then run `npm run check` and `npm run test:e2e`.
- [x] 10.2 Capture before-and-after screenshots of the lobby, a roll, a risky roll, a pass-out, a taxi, a claim, the crowning and the recap, desktop and phone, for the pull request.
