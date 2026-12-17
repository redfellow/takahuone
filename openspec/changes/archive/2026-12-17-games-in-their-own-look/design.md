## Context

The kit and the front page must not name a game, and the games' own stylesheets work only inside their root class.

## Decisions

- A game's card carries its look as data: the background, the line, the two text colours and the font. The kit's `GameName` draws the name, and `gameColours` gives the rest to the page's own stylesheet.
- The logos themselves are not used, because they depend on each game's stylesheet and one of them is a picture of fixed size.
- The name stays ordinary text, so that screen readers and searches find it.
