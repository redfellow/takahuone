# Vielä yhdet

**Vielä yhdet** ("one more round") is a Finnish browser dice game for 2–6 friends, played over a video call. It is one of the games of [Takahuone](../../README.md). It is a push-your-luck pub crawl through Tampere: roll four dice, pair them up, and push your pints up the pubs' rounds. Each roll can take you further, or make you pass out and lose the whole turn.

![A night in progress: eleven Tampere pubs, player coasters on their rounds, and the turn panel](docs/screenshots/table-desktop.jpg)

## How a night goes

![The front page: "Vielä yhdet?" over a Tampere pub, with the Kokoa porukka button](docs/screenshots/front-page.webp)

1. **Kokoa porukka.** The host makes a table and shares its link. Everyone picks a painted character coaster and a drink colour, and taps *Olen valmis*.
2. **Pair the dice.** Your turn starts with a roll of four dice, thrown for you. Choose how to pair them. Each pair's sum moves one of your three pints up a pub, numbered 2–12. Pub 7 is the longest crawl, 2 and 12 the shortest.
3. **Vielä yhdet?** Roll again to go further, or call ***Taksi!*** to bank your pints as coasters.
4. **Sammuit!** If no pairing fits your pints, you pass out and the turn's progress spills.
5. **Kantapaikka.** Reaching the top of a pub makes it your regular, and the other players lose it. The first player with three regular pubs is crowned ***Kapakkakuningas***.

| Lobby | Phone |
| --- | --- |
| ![The lobby with the game modes, character coasters and drink colours](docs/screenshots/lobby.webp) | ![The table on a phone, with the turn panel under the board](docs/screenshots/table-phone.jpg) |

The game runs in the browser on desktop and phones, upright or sideways. It has thrown 3D dice, pouring beer, bar sounds and a recap at the end of the night. Every interface text is in Finnish.

## Where things are

- `src/rules`: the dice rules as pure functions, tested exhaustively over all 1,296 rolls.
- `src/protocol.ts` and `src/server.ts`: the game's moves and lobby choices, and how the shared server plays it.
- `src/web`: the lobby's choices, the table, WebGL dice and Web Audio.
- `public`: art, character paintings and sounds, served under `/games/viela/`.
- `tests/e2e`: Playwright scenarios on desktop and touch phones.
- `docs`: the briefs for the look and the sounds.

How to run it is in the [main README](../../README.md). While the development server runs, the game's sounds can be tuned at http://127.0.0.1:5174/games/viela/soundboard.html. `npm run portraits` cuts the coaster heads from the character paintings.

## Credits and licence

It is an original push-your-luck game with its own theme, art and text. The game that inspired it is in [Takahuone's credits](../../README.md#credits). The pub names are a fond nod to legendary Tampere pubs and imply no affiliation. Likewise, the Karva, Olot and Laura coasters are parodies of Finnish beers and imply no affiliation with any brewery.

The character coasters are cartoon paintings; the original gentlemen come from the Herrasmiespokeri theme of the sibling project Torakkapokeri. The fonts are Alfa Slab One and Caveat (SIL Open Font License), self-hosted from `@fontsource`. Most sounds are synthesized in the browser; the pours and the cheer were generated with ElevenLabs Sound Effects. See [public/audio/SOURCES.md](public/audio/SOURCES.md).

Thanks to jtieli for the lobby background and the Bat-Signal easter egg.

The source code is licensed under the [GNU General Public License v3.0 or later](../../LICENSE). The artwork, character paintings and sounds under `public/` are not covered by that licence; please do not reuse them.
