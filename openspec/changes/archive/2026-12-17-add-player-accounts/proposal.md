# Proposal

## Why

Takahuone players lose access to their results when a room expires and have to set up their appearance again in new rooms. An optional profile gives players the same name, look and personal history on each device while preserving guest play.

## What Changes

- Add Google sign-in and a Takahuone profile for Vielä yhdet, Roachlike and Kaamoskuume.
- Show a private history of match outcomes and opponent names across the three games.
- Keep guest results in the browser, allow a short period for collecting missed results, and offer to import them after sign-in.
- Save a default player name, a custom coaster image and one preferred look across all three games.
- Require the matching account to resume an account-linked seat.

## Capabilities

### New Capabilities

- `player-accounts` — Optional sign-in, sessions and persistent profile defaults.
- `personal-match-history` — Cross-game results, guest collection and verified import.

### Modified Capabilities

- `player-identity` — Account-linked seat recovery and profile defaults when joining.
- `roachlike/player-looks` — Apply saved built-in or custom artwork to the coaster.
- `viela/player-looks` — Apply saved built-in or custom artwork to the coaster.
- `kaamoskuume/player-looks` — Apply saved built-in or custom artwork to the player’s look.

## Impact

The Fastify and Socket.IO runtime, SQLite schema, shared web host and all three games gain profile or history integration. Deployment needs Google sign-in configuration, HTTPS for account sessions and persistent storage for signing keys and uploaded artwork.
