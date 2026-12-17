# Design

## Context

The rules of Vielä yhdet require a roll before anything else in a turn, so the button had no alternative. The quick rules and the tutorial are shared parts of the kit, made for Kaamoskuume (`add-kaamoskuume`).

## Goals / Non-Goals

- Goal: no click without a choice, and one thing at a time on the table.
- Non-goal: changing the rules, or guiding Örkkipokka players with the shared tutorial. It has a guide of its own.

## Decisions

### The player's browser sends the first roll
The table knows when its animations are over, and the server does not. The server still rolls the dice and accepts the same command as before. The alternative, the server rolling when a turn begins, would put two turns into one state and make every viewer untangle them. If the roll does not get through, the browser tries again. When the player is away, nothing is rolled, and the host can skip the turn as before.

### The table turns to the next player after the pass-out
The state changes at once, but the table keeps showing the passed-out player's turn until the blackout ends. The log's new line waits for the dice to settle, so that it does not tell the result early. A player who sees no motion themselves still waits about as long as the others watch.

### Coasters are copied into each game
Games do not import each other, and the kit holds no game's art. Each game therefore has its own copy of the portraits, as Kaamoskuume does.

### Who gets which coaster
The eight characters that are also the cards of Herrasmiespokeri are given out last, so that a player is not mistaken for a card. Anyone can still choose them.

## Risks / Trade-offs

- A player who looks away misses their own first throw → the options wait for them, and the dice are shown in them.
