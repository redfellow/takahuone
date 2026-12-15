# Design

## Context

See proposal.md for motivation. The kit, the contract and per-game styles and files come from `host-games-through-kit`. This design covers what roachlike adds.

Roachlike's `runtime.ts` has the same origin as the kit, but it calls its rules directly and has grown computer timers, votes, a prompt clock, kept recaps and themes. Its whole interface is in one `main.tsx` of about 670 lines, with 4,300 lines of CSS.

## Goals / Non-Goals

**Goals:**
- Roachlike plays as it does today, apart from the differences listed in the proposal.
- Its hidden information stays hidden, proven by tests against what is actually sent.
- Anything added to the contract is optional, so Vielä yhdet does not change.

**Non-Goals:**
- Giving Vielä yhdet computer players, seat votes or kept history.
- Cleaning up roachlike's interface code beyond what the move needs.

## Decisions

### Import with full history, merged with a merge commit

`git subtree add --prefix=games/roachlike` from roachlike's `main`, without squashing, brings in its 92 commits. The pull request must be merged with a merge commit: a squash merge would throw that history away. The import is therefore a pull request of its own, with no other changes, before the port.

*Alternative:* copying the files. Rejected because `git blame` would lose the reasons behind the rules.

### Absent players: each game keeps its own answer

In Vielä yhdet the host skips or removes an absent player and the match plays on with two. Roachlike keeps the seat when three or fewer remain and waits for a replacement chosen by vote. Both are deliberate and follow from the rules: cards must be conserved, pints need not be. The contract's seat removal therefore returns one of three outcomes: removed, match ended, or waiting for a replacement.

Voting lives in the kit, switched on when a game provides replacing a person. The vote only deals in members, connections and time. The rule that a person may not take a seat whose card they have already seen stays in the game.

### Computer players: the kit runs the clock, the game decides

The kit owns computer members, their readiness, the single timer per room and recovery after a restart. The game provides names and the next computer move for a match. Computer moves go through the same checks as human ones.

### History belongs to the game's lobby state

When a match ends, the kit hands it to the game, which may add a recap to its lobby state. The kit asks the game whether that state is worth keeping when the last person disconnects. This keeps recaps with the game that understands them and lets them survive a change of game later.

### Settle small differences towards the shared rules

The proposal lists them. In each case Vielä yhdet's version is the newer one and already tested. Keeping both would mean a setting in the kit that no player would notice.

### Takahuone's landing page is new and neutral

The landing page lives in `apps/web` with its own strings and styles and imports no game's table code. Each game provides a small card with its name, line, player count and picture. Vielä yhdet's painted landing, including the rare Bat-Signal, stays as the look of its join page.

Codex produces the graphics and styling, as for the rest of the app. Takahuone needs a short visual brief of its own first.

### One deployment

Roachlike's image workflow moves here and publishes `ghcr.io/redfellow/takahuone`. Its database is not converted: a room disappears after 30 idle minutes, and its history goes with it.

## Risks / Trade-offs

- [A hidden card leaks through the shared view code] → Keep roachlike's information-boundary tests and add one that scans every message sent to each client for card identities they must not know.
- [4,300 lines of CSS break when nested] → Port the styles in one step and compare screenshots of both themes at desktop and phone sizes.
- [Work continues in the old repository during the port] → Settle its open work first, then treat the old repository as frozen from the import on.
- [The import adds up to about 78 MB of Git data, mostly concept art] → Accepted in exchange for the history.
- [Publishing roachlike under GPL-3.0 needs the rights to everything in it] → The user confirms authorship, and the terms of the generated sounds are checked before the import is merged.

## Migration Plan

1. Deploy Takahuone with both games next to the old roachlike.
2. Point roachlike's address at Takahuone. Old room links then report that the room was not found.
3. Stop the old deployment after a day without rooms, and archive the old repository.

To roll back, point the address at the old deployment, which keeps its own database.

## Open Questions

- Should the härvääjä workspace and its cards move from `roachlike-poker` to this repository? The import leaves `.harvaaja` and `card-plans` under `games/roachlike` untouched, so this can be decided later.
