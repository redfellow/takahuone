# Proposal

## Why

A two-player playtest on 2026-12-11 showed that the table looks warm but feels flat. Every event lands instantly and silently. The dice tumble for 0.44 s, which ends before anyone notices it. Progress is a small glass in a dark cell, and pints become coasters with no transition. Nothing signals the start of a turn, which matters for players half-watching a video call. A push-your-luck game depends on build-up and payoff, and the table currently has neither.

The playtest also found three layout faults: a mid-word break in "Salhojankadun Pub" on option buttons, a phone turn panel that covers the bottom rows of the board, and an empty band under the board on desktop.

## What Changes

- **Sound:** the table gets sound effects for rolling, moving, rolling again, taxi, passing out, claiming a regular pub and crowning the Kapakkakuningas. It also gets occasional quiet pub murmurs that get lower during outcome moments, a mute toggle and volume, and phone vibration on landing dice and passing out.
- **Thrown dice:** four 3D dice are thrown onto the bar top and settle on the server's result. They then fly into the option buttons as their pairs. When the roll could pass the player out, the last die spins longer.
- **Beer columns:** each pub column fills with beer up to the active pint, with foam and a springy slosh as the pint moves up. The last-call round gets a brass bell. A regular pub gets a shutter in the owner's colour with the owner's coaster pinned to the sign.
- **Tipsiness:** the third roll and each subsequent roll within a turn adds sway, a tighter vignette and muffled ambience. Passing out tilts, doubles and blurs the screen, fades to black, then blinks back.
- **Payoffs:** on taxi, the pints flip into coasters under a sweeping taxi light. On claiming a regular pub, rival coasters fly off spinning. Crowning the Kapakkakuningas brings a spotlight and a burst of bottle caps.
- **Night recap:** the end of the match shows an "Illan tilastot" recap built from the match log.
- **Turn handoff:** at the start of your turn, your coaster slides into the turn panel with a bell. The tab title and favicon flag the turn while the tab is in the background.
- **Lettering and surfaces:** self-hosted display fonts, a chalkboard "Illan kulku" log, beer-mat option buttons with a guide line to their pubs, and pub signs that glow while a pint is in that pub.
- **Layout fixes:** pub names break only at word boundaries in option buttons. The phone board stays visible above the open options. The desktop board fills the empty band.
- All motion keeps the existing reduced-motion fallbacks, and all sound has an off switch.

## Capabilities

### New Capabilities

- `game-audio`: sound effects, ambience, the player's sound settings and phone vibration for table events.
- `match-recap`: the end-of-match "Illan tilastot" summary of the night, derived from the match log.
- `visual-presentation`: adds requirements for thrown dice, beer-filled columns, regular-pub shutters, tipsiness, outcome effects, turn handoff, lettering and the layout fixes. Like `show-move-feedback`, this adds requirements to the capability described by the in-progress MVP change, which has no archived main spec yet.

### Modified Capabilities

## Impact

- **Web app:** `apps/web/src/Table.tsx`, `Session.tsx`, `ui.tsx`, `style.css`, `strings.fi.ts`, new audio and effects modules, new assets under `apps/web/public/art/` and `apps/web/public/audio/`.
- **Dependencies:** `motion` (springs and layout animation) for React. No 3D engine: the dice are drawn with a small hand-written WebGL2 renderer, with CSS 3D cubes as the fallback.
- **Rules package:** `packages/game` gets a pure helper for the chance that the next roll passes the player out.
- **Server and protocol:** no changes. Roll counts, outcomes and the log are already in the match view.
- **Tests:** Vitest for the recap stats and the pass-out risk check. Playwright for settings persistence, reduced motion and the layout fixes.
- **Assets:** sounds must be CC0 or self-recorded, with their sources recorded. Fonts must be OFL and self-hosted. Visual assets follow `docs/visual-brief.md`.
