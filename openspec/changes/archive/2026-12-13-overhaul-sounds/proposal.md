# Proposal

## Why

Several table sounds sound odd. The dice rattle does not sound like dice being thrown, and the lobby countdown before a game is silent. Sounds are hard to improve one guess at a time, so they need a way to be tried and chosen by ear.

## What Changes

- Table sounds can be synthesized in the browser from a few parameters each (`apps/web/src/effects/synth.ts`). For each sound, `apps/web/src/effects/sound-config.json` says whether the game plays the synthesized version, with its kept parameters, or the recorded takes.
- The dice are shaken in the hand, and each die lands on wood with bounces and a short tumble, timed to the dice animation.
- Each lobby countdown second knocks on the table, and the game start rings a bell.
- A dev-only soundboard (`/soundboard.html` under `npm run dev`) plays every sound, generates new or close variants and keeps the chosen one by writing the config. It is not part of the production build.
- The pour and the cheer are new takes generated with ElevenLabs Sound Effects, and the taxi keeps its softer recorded take at half volume. The synthesized versions did not convince.
- Recorded effect takes play normalized by peak level, as in Torakkapokeri, so takes from different sources match.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-audio`: the dice sound is a hand shake and table landings, and the lobby countdown and game start have sounds.
