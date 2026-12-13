# Proposal

## Why

New players are confused when the number of dice-pair choices changes from roll to roll, because pairings with no legal move are hidden. With one or two choices, each box also stretches across the whole desktop panel. Once all three pints are in play, nothing shows which lanes the dice can no longer reach.

## What Changes

- Always show the roll's three pairings in the same places. A pairing with no legal move stays visible, greyed out, and every unplayable pair names the reason.
- A pairing whose sums can each be played alone, but not both, shows both as separate picks inside one box.
- Cap a choice box's width on wide screens and centre the row.
- Dim the lanes without a pint slightly once the active player has all three pints in play.

## Capabilities

### New Capabilities

### Modified Capabilities

- `visual-presentation`: turn controls show every pairing, unplayable pairs give a reason, choice boxes have a maximum width, and unreachable lanes dim.

## Impact

`packages/game` (pairing breakdown for the interface), the table's turn controls and board, styles, Finnish strings, unit and browser tests. The server protocol and the option indices sent in commands are unchanged.
