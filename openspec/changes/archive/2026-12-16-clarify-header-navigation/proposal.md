# Clarify header navigation

## Why

The game logo currently takes players to Takahuone, where they can no longer see their current table.

## What Changes

- Place the Takahuone wordmark before the game logo in invite and room headers.
- Confirm navigation to Takahuone from a running game or a lobby with other connected players.
- Let the host use the game logo to return the table to its lobby. Confirm first when this ends a running match.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `rooms` defines the two logos and the confirmed return to a lobby.
- `roachlike/visual-presentation` uses the shared room navigation.

## Impact

Shared room headers, game invite headers and the room's return-to-lobby command.
