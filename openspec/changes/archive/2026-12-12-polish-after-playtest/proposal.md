# Proposal

## Why

The first full two-player playtest of the game-feel work turned up a dozen problems. The board resizes between turns, so every beer column jumps whenever one rises. Animations stutter. The winner has to press "Taksi!" after the game is already won. Small layout faults show on the table and the lobby. Fixing them now, while the playtest is fresh, makes the next session feel finished.

## What Changes

- **Rules:** the match ends the moment a player completes their third regular pub; no "Taksi!" is needed. **BREAKING** for the rule text, not for strategy: a player in that position would always take the taxi.
- **Steady board:** the turn panel keeps one fixed height through rolling, choosing and deciding, so the board never changes size between turns and the other beer columns stay still.
- **Turn panel:** "Vielä yhdet!" and "Taksi!" sit centred, close to where the chosen option was. An option's unplayable pair is dimmed further.
- **Claimed pubs:** a claimed pub's lane no longer shows the owner's coaster; the coaster pinned to the sign stays. The owner's name under the sign never breaks in the middle; a long name is shortened with an ellipsis.
- **Sequencing:** a new throw waits until the previous turn's pass-out spill has finished on each viewer's screen.
- **Night recap:** "Illan tilastot" shows under the final board, across the table's width, instead of in the side panel.
- **Lobby:** clicking the invite link copies it and says so. Each seated player also chooses a drink, whose colour fills the beer columns during their turns.
- **Sound:** the murmur ambience is replaced by occasional bar sounds: glasses clinking, a can opening and beer being poured.
- **Performance:** animations hold a steady frame rate during throws, pint moves and payoffs, after profiling shows where frames are lost.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

These capabilities are defined by changes that are complete but not yet archived (`viela-yhdet-mvp`, `add-game-feel`, `pick-lobby-avatars`). This change adds requirements to them that supersede the named earlier ones.

- `game-rules`: winning on completing a third regular pub, without a taxi (supersedes "Winning").
- `visual-presentation`: steady board and fixed turn panel, centred turn buttons, dimmer unplayable pairs, claimed-lane coasters, owner label, spill before the next throw, smooth animations, copyable invite link.
- `match-recap`: where "Illan tilastot" is shown.
- `player-identity`: a drink choice in the lobby alongside the portrait.
- `game-audio`: bar sounds instead of murmurs (supersedes the murmur part of "Pub ambience").

## Impact

- **Rules package:** `packages/game` ends the match during `choose` when the third claim becomes certain.
- **Protocol and server:** a new `set-drink` lobby command, and the drink on the player's room identity, persisted like the portrait.
- **Web app:** `Table.tsx`, `Session.tsx`, `effects/layout.ts`, `effects/audio.ts`, `effects/events.ts` and `style.css`; Finnish strings for the drinks and the copied invite.
- **Audio assets:** Codex makes new ambience takes from an updated `docs/sound-brief.md`; `apps/web/public/audio/SOURCES.md` is updated.
- **Tests:** rules Vitest cases for the instant win; server tests for `set-drink`; Playwright checks for the steady board, the claimed lane, the recap placement, the invite copy and the drink colour.
