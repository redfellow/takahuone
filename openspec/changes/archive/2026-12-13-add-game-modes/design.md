## Context

The rules live in `packages/game` as pure functions over a `Match`. The server stores rooms as JSON in SQLite and drives matches only through `GameAdapter`. Lobby choices such as portraits, drinks and the open flag are room commands checked in `rooms.ts`.

## Goals / Non-Goals

**Goals:** two optional variants chosen by the host, visible to everyone, with the classic rules as the unchanged default.

**Non-Goals:** combining variants, per-player handicaps, or changing modes in the middle of a night.

## Decisions

- **One exclusive mode, not toggles.** The two variants pull in opposite directions (faster and slower); combining them would make a confusing mix. A single `mode` field keeps the lobby to one choice.
- **The mode lives on the match.** `Match.mode` is optional in the type and read through `modeOf(match)`, which defaults to `"classic"`. Old saved matches keep working without a migration, and every rule function already receives the match.
- **Speed is a change to `step` only.** After the classic legality checks, the new round is raised past every round that another live seat's coaster occupies, capped at the last round. Options, double sums and the pass-out chance all use `step`, so they follow the rule without changes of their own. Removed seats have no coasters, and a claimed pub cannot be advanced, so the cap never lands on someone else's claim.
- **Blocking is a guard on the taxi.** An exported `taxiBlocked(match)` says whether any pint shares its round with another seat's coaster. `applyAction` refuses a taxi when it is true; the web app uses the same function to disable the button. The automatic win in a choice calls `bankPints` directly and is not guarded, so a win is never blocked.
- **Changing the mode resets readiness.** Nobody should start a night under rules they did not agree to, so the server clears ready marks and the countdown, like sitting down does. The command is host-only and lobby-only; it keeps the revision check because it is not a choice about the sender.
- **A ready tap carries the mode it was made for.** Ready commands skip the revision check so that two players readying at once never lose a tap. That would also let a tap sent under the old mode land after the host's change, so the tap names the mode the player saw, and the server refuses it when the mode has changed since.
- **Each choice records how far its pints rose.** A Pikakierros jump climbs more rounds than its dice steps, so the roll record keeps a `rose` count per pub, and a taxi logs its `banked` rounds. The result line, the hop animation and the recap read them; records saved before them fall back to counting steps. The preview calls the rules' own `previewMove`, so it lands where the move will.
- **Display.** The lobby shows three choice buttons to the host and a sign with the mode's name and one-line rule to others. During a match a small label sits in the top bar, the rules dialog adds the mode's rule, and the recap names the mode. In Tukos the turn panel's sizer reserves the blocked reason's line, so the board keeps its height.

## Risks / Trade-offs

- [Blocking can stall a turn] A blocked player may have to keep rolling until they pass out. That is how the variant works; the button explains the reason.
- [Speed jumps change existing coaster positions only through new moves] No migration is needed, because positions are only read when a pint moves.
