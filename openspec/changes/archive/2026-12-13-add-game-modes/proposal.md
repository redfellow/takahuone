## Why

The group wants variety between nights. Two well-known variants of the genre change the pace: Speed makes nights shorter, and Blocking makes them slower and more tactical.

## What Changes

- The host picks one of three game modes in the lobby: *Perinteinen* (the current rules, the default), *Pikakierros* (Speed) or *Tukos* (Blocking).
- Every person in the lobby sees the chosen mode. Changing it clears everyone's ready marks and stops a running countdown.
- **Pikakierros:** a pint that would land on a round holding another player's coaster jumps over it to the next free round.
- **Tukos:** a taxi is refused while any of the player's pints sits on a round holding another player's coaster.
- The match records its mode. The top bar and the rules dialog show the mode during a night, and the recap names it.
- A rematch keeps the mode. A saved room or match from before this change plays *Perinteinen*.

## Capabilities

### New Capabilities

- `game-modes`: choosing a mode in the lobby, and the Speed and Blocking rules.

### Modified Capabilities

None. The classic rules in `game-rules` are unchanged and stay the default.

## Impact

- `packages/game`: `GAME_MODES`, the mode on `Match`, the jump in `step`, `taxiBlocked` and the taxi check.
- `packages/protocol`: a host `set-mode` command and the mode in `RoomView`.
- `apps/server`: the room stores the mode, passes it to new matches and defaults old saves.
- `apps/web`: the lobby picker, the top-bar label, the blocked Taxi button with its reason, the rules dialog and the recap.
