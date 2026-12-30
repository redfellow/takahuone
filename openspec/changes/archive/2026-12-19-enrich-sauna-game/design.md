# Design

## Context

See proposal.md for motivation. The kit has a tutorial that a game fills with its own lessons, and Kaamoskuume has a pattern for achievements.

## Goals / Non-Goals

**Goals:** use the patterns that exist, and keep unnoticed lies secret until the match is over.

**Non-Goals:** clever computer players. They are there for trying the game.

## Decisions

### A tally on the seat, kept on the server

The log forgets old events and never knows about unnoticed lies, so each seat counts what it does as it happens. The view is built field by field and leaves the tally out. It gets a list of achievements instead, which is empty until the match has ended with a winner.

### The reveal is only a matter of the browser

The event already holds the card and the verdict. The browser turns the card over in 0.9 seconds and shows the verdict after that; the sound follows the same timing. The game does not wait longer: the loser may go on at once, and the card stays in sight for five seconds as before. With reduced motion everything is there at once.

### Lessons beside the cards

On a desktop a lesson has a column of its own in the panel of the hand. On a phone it comes between the heading and the hand. It never covers a choice in either.

### Computers

An honest card is played three times out of four instead of nine out of ten. Cards seen in challenges are won and never return to the game, so they count as known when a claim is judged. In 400 simulated matches for each size and mode, the mean length stayed within one turn of the earlier figures, so the numbers of cards to draw stay as they are.

## Risks / Trade-offs

- A lesson makes the page taller than the screen on a phone during the first match → it can be dismissed, and one about a choice goes away by itself.
