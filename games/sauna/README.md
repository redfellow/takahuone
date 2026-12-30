# Saunapeli

A bluffing card game for 2–6 bathers. Saunapeli is a working title. Throw a card face down on the stove and claim its scent and how many ladles it was. Every claim must beat the last one, so sooner or later everybody lies, and anyone may say so. The winner of a challenge takes the pile. Getting rid of every card without being caught earns a golden ladle, and two of them win the match. Otherwise the points decide when the firewood runs out.

The theme, the texts and the drawings are our own. The board game behind the rules is in [Takahuone's credits](../../README.md#credits).

![The table: the bathers on the left, the stove with a claim in the middle, and the viewer's own cards with the claims they may make](docs/screenshots/table-desktop.jpg)

## How it is built

- `src/rules/index.ts`: the rules. `view.ts` builds what each person may see, and `computer.ts` has the computer players, which decide from the same view as a person in their seat. `achievements.ts` tells what the players are remembered for.
- `src/server.ts`: the game as the kit's server sees it, with the lobby's length choice.
- `src/web`: the lobby and the table. `lessons.ts` tells when the tutorial explains what. `sound.ts` synthesizes every sound. The title is one constant in `strings.fi.ts`.

## Sources

The pictures in `public/art` were painted for this game with an image generation model, one file for each thing; see [their list](public/art/SOURCES.md). The portraits in `public/heads` are the group's characters from [Vielä yhdet](../viela/README.md), and the same terms apply.
