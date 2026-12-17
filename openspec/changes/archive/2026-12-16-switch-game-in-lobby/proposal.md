# Proposal

## Why

A group that wants to play something else now has to open a new room and share a new link. Letting the host change the game in the lobby keeps the same friends at the same table for the whole evening.

This is the last of three changes. It depends on `add-roachlike`.

## What Changes

- The host gets a "Vaihda peliä" control in the lobby that offers the other hosted games.
- Changing the game keeps the link, the members, the host and the room's visibility. Everyone has to ready up again.
- Seats are kept as far as the new game allows: computer players leave if it has none, and people beyond its highest player count become spectators.
- Each game's choices and history in the room are kept, so changing back restores portraits, drinks, mode, theme and recaps.

Out of scope: changing the game during a match, suggestions or votes by other members, and statistics across games.

## Capabilities

### New Capabilities

- `game-switching`: how the host changes a room's game and what carries over.

### Modified Capabilities

- `persistence`: a room with kept history outlives its last online member, whichever of its games the history belongs to.

## Impact

- `packages/kit`: one new host command, the ready key, the lobby frame and its strings.
- `apps/web`: the room page loads another game's code while the person stays connected.
- The games themselves do not change.
