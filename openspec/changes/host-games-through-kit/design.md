# Design

## Context

See proposal.md for motivation. What shapes the approach:

- `apps/server/src/rooms.ts` already starts and advances matches through `GameAdapter`, but it also reads `game.seats`, `game.log` and `game.endReason`, owns Vielä yhdet's mode, background, portraits and drinks, and writes its notices.
- Vielä yhdet sends the whole match to everyone. Roachlike must not: it projects hands per person.
- Roachlike also has computer players, seat-replacement votes, kept recaps and a different answer to a seat being removed. The contract must leave room for these, but this change only builds what Vielä yhdet uses.
- Both games style `body`, headings and 24 identical class names, and both serve files from `/audio`.

## Goals / Non-Goals

**Goals:**
- The kit contains no game's name, rules or wording.
- A game is added by creating one folder under `games/` and adding one line in each host.
- Vielä yhdet's existing tests pass with changes only to imports, paths and the message envelope.

**Non-Goals:**
- Loading games at runtime or from other repositories. Games are ordinary workspace packages.
- Redesigning Vielä yhdet's lobby, table or landing page.

## Decisions

### Layout and dependency direction

```
apps/server        starts the kit with the list of games
apps/web           routing, landing, list of games
packages/kit       /protocol  envelope, views, names
                   /server    rooms, identity, storage, sockets
                   /web       room session, lobby frame, dialogs, settings
games/viela        src/rules, src/server, src/web, public, tests
```

Imports go one way: apps → games → kit. ESLint's `no-restricted-imports` enforces that the kit never imports a game and that games never import each other. Packages are named `@takahuone/kit`, `@takahuone/viela` and so on.

*Alternative:* one package per layer per game, as today (`game`, `protocol`, `web`). Rejected because it triples the number of packages for each game. Separate entry points keep server code out of the browser bundle just as well.

### The contract has a required core and optional abilities

The required core is: identifier, seat limits, action schemas, starting lobby state, starting a match, applying an action, the active seat, whether the match has ended, the view for a person, removing a seat and ending the match. Optional abilities are switched on by providing them. Vielä yhdet provides skipping a turn. `add-roachlike` adds replacing a person, computer players and kept history.

The room host asks the game for anything it now reads from the match directly, so a match is opaque to the kit. Notices are returned by the game together with the new state, because their wording belongs to the game.

*Alternative:* a base class with overridable methods. Rejected because plain objects of functions match the existing adapter and are simpler to test.

### Lobby state is stored per game

A room stores `gameId`, `match` and `lobbies`, a record from game identifier to that game's own lobby state: settings such as the mode, and each member's look. With one game the record has one entry. Storing it this way now means that switching games later needs no new storage format.

### A ready mark names what it was made for

Today a ready command carries the mode the player saw. The kit generalizes this: the game derives a short key from its lobby state, the ready command carries the key, and the server refuses a stale one. For Vielä yhdet the key is the mode.

### The kit owns the lobby frame, the game fills it

Seats, readiness, the invite link, visibility, removal and leaving are the same in every game, so the kit renders them. A game supplies the seat's badge, its own lobby controls, its table, its rules help and its strings. The kit's own player-facing texts live in the kit's `strings.fi.ts`.

### Each game's styles and files are fenced in

- A game renders inside an element with its own class, and its stylesheet is nested under that class with native CSS nesting. Rules now on `:root`, `html` and `body` move to that element. Keyframes and custom properties that could clash get the game's prefix.
- A game's `public` folder is served under `/games/<id>/`. A small Vite plugin serves it in development and copies it into the build, in the same way that the soundboard plugin already extends Vite.
- The browser loads a game's code and styles only when it opens a room of that game.

*Alternative:* CSS modules. Rejected because it would rewrite every class name in 1,700 lines of CSS and in the browser tests.

### Old rooms are converted once on load

A stored room without `gameId` is read as Vielä yhdet, and its mode, background and looks move into the lobby state. Rooms expire after 30 idle minutes, so the conversion can be deleted in a later release.

### Specs follow the code

Shared capabilities stay at the top of `openspec/specs/`. Each game's capabilities move under a folder with its name, because both games have a `game-rules`, a `game-audio` and a `visual-presentation`. The move is a plain `git mv` without text changes. `departures` moves too: what happens to an absent player's seat differs by game.

## Risks / Trade-offs

- [The contract is shaped by one game and may not fit the second] → It was drafted against roachlike's code as well, and `add-roachlike` follows directly. Changing the contract then is expected and cheap, because everything is in one repository.
- [Moving almost every file makes open branches hard to merge] → Merge or drop the open Vielä yhdet branches first. Do the moves in commits of their own, so that git tracks them as renames.
- [Nesting the stylesheet raises every selector's weight and can shift the look] → All selectors rise equally. Compare screenshots of the landing page, lobby, table and recap at desktop and phone sizes before and after.
- [Server code could leak into the browser bundle through a shared entry point] → Entry points are separate, and lint forbids web code from importing `/server`.

## Migration Plan

1. Back up the database with the old `npm run backup`.
2. Copy the database to the new file name in the new volume, or start empty: rooms are short-lived, so this only loses games in progress.
3. Set the `TAKAHUONE_` variables and start the new Compose project. Ports stay the same.

To roll back, start the old image with its old volume, which the new project does not touch.
