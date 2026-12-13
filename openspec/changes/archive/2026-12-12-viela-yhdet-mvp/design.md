# Design

## Context

`viela-yhdet/` is empty apart from OpenSpec. The sibling `../torakkapokeri` (v0.8.0, commit `58ce948`) is a working friend-group browser game built from:

- `packages/game` (pure rules) and `packages/protocol` (Zod command schemas and view types);
- `apps/server`: `runtime.ts` (about 460 lines) holds Fastify, Socket.IO, rooms, lobby, identity, countdown, computer timers and game dispatch in one `createRuntime`, and `store.ts` is a 30-line SQLite store of whole-room JSON plus a command-receipt table;
- `apps/web`: React 19 and Vite, one large `main.tsx`, Finnish copy in `strings.fi.ts`, BEM CSS, and the Herrasmiespokeri theme assets in `public/themes/herrasmiespokeri/` (eight `card-icons/*.png` and eight `card-faces/*.png`);
- tooling: npm workspaces, strict TypeScript, ESLint with Stylistic rules, Vitest, Playwright, and a Dockerfile.

Its room layer is game-agnostic in behaviour, but in code it is interleaved with card-game concepts such as hidden hands, `promptKey`, themes, votes, history and computer players. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**

- Ship a playable MVP quickly by adapting Torakkapokeri's proven room, identity and persistence code.
- Keep the room layer and the game layer separate in this repo, so a later shared package is a mechanical extraction.
- Keep the rules pure, deterministic under injected randomness, and fully unit-tested.
- Let Codex own the graphics and visual style without blocking the functional build.

**Non-Goals:**

- No changes to Torakkapokeri and no shared npm package in this change.
- No computer players or solo mode. Testing uses two devices or two browser profiles.
- No sound effects, achievements, match history, themes, seat-replacement voting or built-in video.
- No accounts and no multi-server scaling.

## Decisions

### 1. Copy and adapt rather than extract a shared package

Copy Torakkapokeri's tooling, `store.ts` and the room, lobby and identity parts of `runtime.ts`, the socket session hook and the landing and lobby screens, then adapt them. Leave out everything about computer players, themes, votes and history.

- Alternative: first extract a shared rooms package from Torakkapokeri. That means refactoring a live game, plus cross-repo versioning, for an unproven second consumer.

### 2. Split the server into a room host and a game adapter

`apps/server/src/rooms.ts` owns membership, seating, readiness, countdown, host role, open listing, expiry, socket wiring and persistence. It talks to the game only through a small adapter interface:

- `start(people, random, now)`;
- `apply(match, seatId, action, random, now)`;
- `activeSeat(match)`;
- `isEnded(match)`;
- `skipTurn(match, now)`;
- `removeSeat(match, seatId)`;
- `end(match, now)`.

`apps/server/src/game-adapter.ts` implements it with `packages/game`.

- Alternative: a literal copy of `runtime.ts` with edits in place. That is faster on day one but harder to extract later.

### 3. Game state model (`packages/game`)

```
Match {
  id, startedAt, endedAt, seats: Seat[]          // id, personId, name, removed
  pubs: Record<2..12, { coasters: Record<seatId, round>, regularOf: seatId | null }>
  turn: { seatId, phase: "roll" | "choose" | "decide", rolls: number, lastActionAt: number,
          dice: [n,n,n,n] | null, options: Option[], pints: Record<pub, round> }
  log: TurnLogEntry[]   // rolls, choices, end: "taxi" | "passed-out" (+ flavour index) | "skipped" | "won"
  winnerSeatId: string | null
  endReason: "won" | "ended-by-host" | "too-few-players" | null
}
Option = { pairing: 0|1|2, pubs: number[] }      // e.g. [6, 8], [5], [3, 3]
GameAction = { type: "roll" } | { type: "choose"; option: number } | { type: "taxi" }
```

- `roll` is legal in the `roll` and `decide` phases, which is how Tilaa kalja and Vielä yhdet work.
- The dice and the passing-out flavour index come from the injected `Random` inside `applyAction`. They are stored in the match, so a restart never re-rolls, and every client shows the same flavour line.
- Passing out is resolved inside the same `roll` transition: the log entry is written and the turn passes. The dice that caused it stay in the log for the "Sammuit!" display.
- Options are computed once per roll and stored. `choose` refers to an option index, and the room revision check guards against a stale index.
- `ROUNDS` is a `const` table. Legal-move logic is one function, tested against the spec scenarios plus exhaustive checks over all 1296 dice outcomes for invariants: no duplicate options, at most 3 pints, never past the last round, never into a regular pub.
- `lastActionAt` drives the host's 60-second skip check, replacing Torakkapokeri's `promptAt`.

### 4. No per-person projection

All game state is public (spec `game-rules` "Public state"), so the room view embeds the match as is. Each recipient's view differs only by `me`.

### 5. Protocol (`packages/protocol`)

Reuse Torakkapokeri's envelope: `{ id, revision, action }` with `ready`, `sit`, `stand`, `leave-table`, `set-open`, `rematch`, `lobby`, `end`, `close-lobby` and `remove`, plus `game` with the `GameAction` above and `skip-turn`. Drop `add-computer`, `set-theme`, `request-seat` and `vote`. The `join` schema and `Reply` stay unchanged.

### 6. Player identity: colour plus gentleman coaster

Replace Torakkapokeri's six abstract icon shapes with the eight gentlemen. Member gets `{ colour: 0..7, gentleman: 0..7 }`, assigned the same way as `assignPlayerIcon`: least-used first, and re-picked on `sit` if a seated player already holds it.

The eight `card-icons/*.png` are copied into `apps/web/public/coasters/gentlemen/` as the source art. The coaster frame around them comes from Codex (decision 8).

### 7. Theme content

These are content tables in `packages/game` (pub numbers) and `apps/web/src/strings.fi.ts` (all text), and can be revised without touching logic.

**Pub names**, legendary Tampere pubs, confirmed by the user on 2026-12-11. The short pubs 2 and 12 and the tall 7 are the most iconic. The names are used as text only, with no logos.

| Pub | Name | Pub | Name |
|---|---|---|---|
| 2 | Ohranjyvä | 8 | Tavara-asema |
| 3 | Pispalan Pulteri | 9 | Vastavirta |
| 4 | Salhojankadun Pub | 10 | Ruma |
| 5 | Vanha Monttu | 11 | Paapan Kapakka |
| 6 | Telakka | 12 | Teerenpeli |
| 7 | Plevna | | |

**Passing-out flavour lines**, indexed:

- *Laatta lensi.* (you threw up)
- *Nukahdit tiskille.* (you fell asleep on the bar)
- *Portsari heitti ulos — liian kännissä.* (the bouncer threw you out, too drunk)
- *Taju lähti kesken tarinan.* (you blacked out mid-story)

**Room codes** follow `adjective-place-thing` from 12×12×12 ASCII word lists, for example `kuohuva-kulmakapakan-tuoppi`.

### 8. Graphics and visual style by Codex, via Piippu

I build the functional UI first, with plain placeholder styling and stable markup:

- BEM blocks `board`, `pub`, `coaster`, `pint`, `dice`, `turn-controls`, `player-panel` and `outcome`;
- CSS custom properties for colours and sizes;
- asset slots under `apps/web/public/art/`.

I then write a visual brief in `docs/visual-brief.md`. It covers:

- tone: a Tampere pub-crawl night, warm bar lights, a worn wooden bar top, beer foam;
- the board layout constraints (11 columns, 3–13 rounds, 360 px phones);
- the asset list:
  - a coaster frame that takes a gentleman icon and a player colour;
  - a pint marker;
  - dice faces;
  - pub column art and signs;
  - backgrounds;
  - outcome moments for Sammuit!, Taksi!, a new regular pub and Kapakkakuningas;
  - a logo and favicon;
- the file names and CSS hooks to deliver into.

The brief goes to Codex through Piippu's `codex-relay`. Codex delivers the assets and a stylesheet on its own branch or in the working tree, as agreed in the relay thread. I then integrate them, check them against the `visual-presentation` scenarios, and fine-tune.

- Alternative: Claude draws the SVG art itself. The user chose Codex for visuals.

### 9. Web client structure

Split by screen instead of one large `main.tsx`:

- `main.tsx`: `App` with routing and the landing page;
- `useRoomSession.ts`: socket and token logic, adapted from Torakkapokeri's `Session`;
- `Session.tsx`: the room shell (top bar, host's end-match control) and the `Lobby`;
- `Table.tsx`: the match screen, with the board, dice and turn controls, player panels, host controls, log and `Outcome` moments as sections of one component that share the turn state;
- `ui.tsx`: shared pieces (`Coaster`, `Portrait`, `Modal`, confirmations, `RulesHelp`);
- `strings.fi.ts`.

The match screen was first planned as separate `Board`, `Dice`, `TurnControls`, `PlayerPanel` and `HostControls` components. They stayed together in `Table.tsx` because they all read the same option preview and turn state; split them if the file grows hard to follow.

The board is a CSS grid of 11 columns, which fits 360 px portrait at about 30 px per column. On narrow screens the turn controls sit in a sticky bottom bar. Option preview is client-side only and computes target rounds from the stored option.

### 10. Runtime configuration

Use the same `Store` (WAL, `synchronous = FULL`, receipts table). The database is `data/viela-yhdet.sqlite`, and the environment variables are `VIELA_DB` and `VIELA_COUNTDOWN_MS`, keeping `HOST` and `PORT`.

- The default port is 3002 and the Vite dev port is 5174, so it runs beside Torakkapokeri.
- A `VIELA_TEST_DICE` hook exists only for development and e2e: it lets Playwright force dice sequences for passing-out and taxi scenarios. It is refused when `NODE_ENV=production`.

## Risks / Trade-offs

- [Copied room code drifts from Torakkapokeri] → Note the origin commit `58ce948` in a header comment of `rooms.ts`, so it is easy to diff.
- [Eleven columns on a 360 px phone get cramped] → Columns scale; coasters stack side by side in a round and are told apart by gentleman as well as colour; there is a Playwright check at 375×812.
- [Codex output doesn't fit the markup, or arrives late] → The brief fixes the class names, asset paths and sizes; the placeholder UI is fully playable without the art; I fine-tune after.
- [A game where one player is idle blocks everyone] → The host skip after 60 s, removal and ending (spec `departures`).
- [Real pub names] → Used as affectionate text labels only, with no logos or claims of affiliation. The list is easy to edit.
- [Friends-only name reclaim can be abused] → Accepted trust model, the same as Torakkapokeri; documented in the README.

## Migration Plan

Greenfield. Initialize git; scaffold; develop behind `npm run dev`. Deployment mirrors Torakkapokeri's Docker and reverse-proxy setup on its own port and database volume. Rollback means stopping the container; there is no shared data.

## Open Questions

- Hosting address and reverse-proxy path for the deployed instance are needed only at release time.
