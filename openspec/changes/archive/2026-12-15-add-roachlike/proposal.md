# Proposal

## Why

Takahuone can host several games but has only Vielä yhdet. Bringing in roachlike gives the group one address for both, ends the second copy of the room code, and proves that the shared layer suits a game with hidden cards and computer players.

This is the second of three changes. It depends on `host-games-through-kit`.

## What Changes

- Roachlike's repository is merged into `games/roachlike` with its full commit history, and its server and lobby are replaced by the kit.
- The landing page becomes Takahuone's own: a person picks a game, creates a room, or joins an open room of either game. An invite link still goes straight to its room.
- The game contract gains the abilities roachlike needs: computer players, replacing a person in a seat, and a kept match history.
- Roachlike keeps its rules, themes, computer players, seat votes, achievements and sounds. Small differences in the room rules are settled in favour of the shared ones:
  - A person whose seat was removed can come back by name as a spectator. Roachlike used to refuse them unless their browser still held their token.
  - People can leave once a match has ended, not only in the lobby.
  - Name length is counted in whole characters, so a single emoji no longer counts as two.
  - Room codes come from the shared pub word list.
- **BREAKING (deployment):** roachlike stops being a separate deployment. Rooms and match history in its old database are not carried over.

Out of scope: changing a room's game after it is created.

## Capabilities

### New Capabilities

- `game-picker`: Takahuone's landing page, where people choose a game and find open rooms.

### Modified Capabilities

- `game-hosting`: a room must name its game, and a game can show its look before a person joins.
- `rooms`: the open-room list names each room's game.
- `persistence`: a lobby that holds match history outlives its last online member, until the normal expiry.
- `player-identity`: rejoining by name after a seat was removed.

Roachlike's own specs arrive with its history and move to `openspec/specs/roachlike/`: `computer-players`, `departures`, `game-audio`, `game-rules`, `match-achievements`, `onboarding`, `seat-replacement` and `visual-presentation`. Its `rooms`, `persistence` and `player-identity` are covered by the shared ones. The few parts that are roachlike's alone move into its other specs.

## Impact

- New `games/roachlike`, including art, sounds, documents and tests.
- `packages/kit`: new optional abilities in the contract.
- `apps/web`: a new landing page. Vielä yhdet's current landing page becomes its join page.
- Licence: roachlike has no licence file. Joining this repository puts it under GPL-3.0.
- The `roachlike-poker` repository is archived once the new deployment works.
