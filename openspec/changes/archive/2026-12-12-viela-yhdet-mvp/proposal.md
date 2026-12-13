# Proposal

## Why

Our friend group wants a second browser game to play over a video call, next to Torakkapokeri: a quick, loud push-your-luck dice game in the genre of Can't Stop. It should be fully Finnish and themed around a Tampere pub crawl. Torakkapokeri already solved the hard parts of friend-group browser multiplayer (rooms, invite links, lobbies, reconnects and durable state), so a new game can be built quickly by adapting that foundation.

## What Changes

- New project "Vielä yhdet" ("one more beer") in this repository: an original pub-crawl push-your-luck dice game for 2–6 players in the browser. Nothing of Can't Stop's name, art, board look or text is reused; only the genre mechanics are.
- Theme vocabulary (all UI text in Finnish):
  - The board is a pub crawl (*kapakkakierros*) of eleven pubs (*kuppilat*), numbered 2–12 and named after legendary Tampere pubs. Each pub has its own number of rounds.
  - The three temporary turn markers are the pints in hand (*tuopit*).
  - Each player's permanent markers are their beer coasters (*lasinaluset*), left on the round they reached. Each player's coaster carries one of the Herrasmiespokeri gentlemen from Torakkapokeri (Härvääjä, Murre, Kiltti and the others).
  - The roll is **Tilaa kalja** ("Order a beer"), pressing on is **Vielä yhdet!**, and banking is **Taksi!**.
  - Busting is **Sammuit!** ("You passed out!"), with a random flavour line about throwing up, falling asleep on the bar or being thrown out too drunk. The turn's progress is lost.
  - Reaching a pub's last round makes it your regular pub (*kantapaikka*) and sweeps rivals' coasters off. The first to win three regular pubs is the *Kapakkakuningas* (King of the Pubs).
- Server-authoritative game rules: dice rolling, pairing choices, pint and coaster movement, busting, claiming pubs and winning.
- Rooms with three-word Finnish beer-themed invite codes, an open-room list, a lobby, host controls, ready-up countdown and spectators, adapted from Torakkapokeri.
- Name-based player identity and reconnect, durable SQLite persistence with command receipts, and host tools for absent players: skip an idle player's turn, remove an offline player, or end the match.
- A responsive Finnish table UI for desktop and phone. Codex produces the graphics and visual styling through Piippu's relay, and Claude puts them in place and fine-tunes them.

## Capabilities

### New Capabilities

- `game-rules`: dice, pairings, pints, coasters, passing out, taking a taxi, claiming regular pubs, winning, turn order and the public game view.
- `rooms`: room creation and codes, open listing, joining, seating, ready countdown, lobby and host controls, rematch.
- `player-identity`: names, session tokens, same-name reclaim, player colour and gentleman coaster, one active device per person.
- `departures`: what happens when a player disconnects, idles on their turn, is removed by the host, or the host ends the match.
- `persistence`: durable room and match state, duplicate-command protection, restart recovery and stale-room cleanup.
- `visual-presentation`: the Finnish pub-crawl board, dice and turn controls, outcome moments, responsive layout and rules help.

### Modified Capabilities

None. This is a new project with no existing specs.

## Impact

- New TypeScript npm-workspace monorepo in `viela-yhdet/` (`apps/web`, `apps/server`, `packages/game`, `packages/protocol`, `tests/e2e`), modelled on `../torakkapokeri`.
- Adapted from Torakkapokeri:
  - the server runtime's room, lobby, identity and persistence parts;
  - the SQLite store and the Socket.IO command protocol;
  - the React session and lobby screens;
  - the tooling (ESLint style, tsconfig, Vitest, Playwright, Vite and Docker);
  - the eight Herrasmiespokeri character icons for the coasters.
- New: the dice game rules package, its protocol schemas, the board UI, Finnish copy, and graphics from Codex.
- Dependencies are the same as Torakkapokeri's, with nothing new: Fastify, Socket.IO, better-sqlite3, React, Vite, Zod, Vitest and Playwright. Node.js 24 or newer.
- Out of scope: computer players, solo play, sound effects, match history and achievements.
- Torakkapokeri itself is not modified.
