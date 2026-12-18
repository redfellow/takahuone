## Why

Vielä yhdet's logo is drawn with stroked letters, not set in a font. On the front page its name was written in Alfa Slab One instead, which looked much heavier than the logo in the game. The front page's own headings used the same font, whose only weight is very heavy.

## What Changes

- A game may give a picture of its name's lettering. Where a game is named in its own look, that picture is shown in place of the name in a font. Vielä yhdet gives its logo's letters.
- The front page headings and the Takahuone name in the shared top bar use Bitter at weight 800.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-picker`: a game's name may be shown as its logo's lettering.
- `game-switching`: so may the games to change to.

## Impact

The kit's `GameCard.look` gets an optional `wordmark`, which `GameName` shows as a picture with the name as its alternative text. Vielä yhdet adds `art/wordmark.svg`. The kit loads Bitter for the top bar, and the front page uses it for its headings.
