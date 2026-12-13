## Why

The game mode belongs with room settings, and a pending mode, character, or drink choice should leave the rest of the lobby visually steady.

## What Changes

- Place the game mode picker and guest readout in the lobby sidebar.
- Display the blocking mode as “Varattu pöytä”.
- Preserve the appearance of other lobby controls while a mode, character, or drink command is pending.
- Refine the mode cards and show the invite link on one line with middle truncation.
- Fit the drink choices in one desktop row and the character coasters in three even rows where space allows.
- Keep the interface stable when changing the background or room visibility.
- Preview the selected drink with a tile fill and shared, distinct glass shapes in the lobby and on the board.
- Use the lobby success color on the ready button once readiness is confirmed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-modes`: Update the blocking mode name and clarify how the lobby presents mode changes.

- `visual-presentation`: Preview the selected drink fill and glass in the lobby and match.

## Impact

Lobby rendering, client command feedback, Finnish mode labels, and browser validation.
