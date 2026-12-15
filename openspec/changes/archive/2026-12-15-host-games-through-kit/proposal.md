# Proposal

## Why

Vielä yhdet and roachlike share one ancestry: the room, lobby, identity and storage code is copied between two repositories and is already drifting apart. This repository becomes Takahuone, one app that hosts several games, so that layer is written once and a third game only has to bring its own rules and table.

This is the first of three changes. It moves Vielä yhdet onto the shared layer without changing how it plays. `add-roachlike` and `switch-game-in-lobby` build on it.

## What Changes

- The repository is laid out as a monorepo: `packages/kit` for everything the games share, `games/viela` for Vielä yhdet, and `apps/server` and `apps/web` as thin hosts that list the games.
- A game contract defines what a game gives the kit: its rules, its lobby choices, what each viewer may see, and its lobby and table interface.
- Every room records which game it plays. A room's commands are checked against that game.
- Every person gets a view made for them, so a game can keep information hidden. Vielä yhdet keeps showing everything to everyone.
- **BREAKING (deployment):** environment variables change prefix from `VIELA_` to `TAKAHUONE_`, and the database file, Docker image and Compose project are renamed to `takahuone`.
- Players see no difference, except that browsers ask for a name once more because the stored keys are renamed.

Out of scope: a game picker, roachlike and switching games.

## Capabilities

### New Capabilities

- `game-hosting`: how a room is tied to one game, how that game's commands are checked, and what each viewer receives.
- `viela/player-looks`: the colours, portraits and drinks of Vielä yhdet, moved out of `player-identity` unchanged.

### Modified Capabilities

- `persistence`: restart and stale-command rules are stated for any game instead of naming pints, portraits and drinks.
- `player-identity`: loses the Vielä yhdet look requirements, which move to `viela/player-looks`.

## Impact

- `apps/server/src/rooms.ts`, `store.ts` and `game-adapter.ts` move to `packages/kit`, which no longer knows any game.
- `packages/game` and the game parts of `packages/protocol` and `apps/web` move to `games/viela`.
- `apps/web` keeps routing, the landing page and the list of games.
- Vielä yhdet's own specs move unchanged to `openspec/specs/viela/`: `departures`, `game-audio`, `game-modes`, `game-rules`, `landing-background-variants`, `match-recap` and `visual-presentation`.
- `Dockerfile`, `compose.yaml`, `ops/backup.ts`, `.claude/launch.json`, `README.md`, `AGENTS.md` and `openspec/config.yaml` follow the new names and paths.
