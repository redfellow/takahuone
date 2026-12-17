# Kaamoskuume

A push-your-luck game for 2–6 prospectors. Everyone shares one cabin and one bundle of torches. The first piece of gold fits in the pocket, but the more you carry, the slower you wade and the faster everyone's light runs out. When the torches are gone, the wolves come, and whoever is still out loses their load.

The rules follow the group's own Finnish rulebook, softened after playing it. It adapts the structure of the board game Deep Sea Adventure by Jun and Goro Sasaki (Oink Games). The theme, the texts and the drawings are our own.

## How it is built

- `src/rules/index.ts`: the rules. `view.ts` builds what everyone may see, `forecast.ts` the estimates shown on a player's turn, and `computer.ts` the computer prospectors, which decide from the same public view.
- `src/server.ts`: the game as the kit's server sees it.
- `src/web`: the lobby and the table. `playback.ts` plays the match's event log as dice, steps, wolves and results. `sound.ts` plays the recordings in [`public/audio`](public/audio/SOURCES.md) and synthesizes the steps, the turn bell and the countdown. `lessons.ts` decides when the tutorial tells what.

With `TAKAHUONE_TEST_DICE=1`, `POST /api/test/kaamos-dice {roomId, dice}` forces the next dice, each 1–3.

## Sources

- The paintings in `public/art` were made for this game with an image model, from the briefs in `docs`. `public/art/SOURCES.md` has the prompt of each.
- The portraits in `public/heads` are the group's characters from [Vielä yhdet](../viela/README.md), and the same terms apply.
- Some of the prospectors' comments bow to the film *Kummeli Kultakuume* (1997). None of them is a line from the film word for word.
