# Proposal

## Why

Several table sounds sound odd. The dice rattle does not sound like dice being thrown, and the lobby countdown before a game is silent. Sounds are hard to improve one guess at a time, so they need a way to be tried and chosen by ear.

## What Changes

- Table sounds can be synthesized in the browser from a few parameters each (`apps/web/src/effects/synth.ts`). For each sound, `apps/web/src/effects/sound-config.json` says whether the game plays the synthesized version, with its kept parameters, or the recorded takes.
- The dice are shaken in the hand, and each die lands on wood with bounces and a short tumble, timed to the dice animation.
- Each lobby countdown second knocks on the table, and the game start rings a bell.
- A dev-only soundboard (`/soundboard.html` under `npm run dev`) plays every sound, generates new or close variants and keeps the chosen one by writing the config. It is not part of the production build.
- The pour, the taxi and the cheer still need better sounds. The synthesized versions do not convince; they will be generated as recordings in a follow-up.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-audio`: the dice sound is a hand shake and table landings, and the lobby countdown and game start have sounds.
