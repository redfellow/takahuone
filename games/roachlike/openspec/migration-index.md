# Documentation migration index

[Root OpenSpec](../../../openspec/specs/) is canonical for approved requirements. The `add-roachlike` integration change relocates the eight game-specific capabilities and folds the three duplicated capabilities into the shared specs. The [standalone change archive](changes/archive/) records earlier decisions; it is not a second source of current requirements. Archival alone does not establish Git integration, deployment or user acceptance.

## Canonical locations

| Scope | Current specification | Historical source |
| --- | --- | --- |
| Rules, private views, turn flow | [game-rules](../../../openspec/specs/roachlike/game-rules/spec.md) | [Game-rules change](changes/archive/2026-11-08-game-rules-spec-in-packages-game-checked/proposal.md) |
| Computer players | [computer-players](../../../openspec/specs/roachlike/computer-players/spec.md) | [Computer-player change](changes/archive/2026-11-08-spec-the-computer-players/proposal.md), [later computer-rematch change](changes/archive/2026-11-15-dont-trhow-everyone-into-lobby-when-host/proposal.md) |
| Removal, redistribution and recovery | [departures](../../../openspec/specs/roachlike/departures/spec.md) | [Rooms and recovery change](changes/archive/2026-11-08-spec-rooms-identity-spectators-reconnect/proposal.md) |
| Changes of seat control | [seat-replacement](../../../openspec/specs/roachlike/seat-replacement/spec.md) | [Rooms and recovery change](changes/archive/2026-11-08-spec-rooms-identity-spectators-reconnect/proposal.md) |
| Prediction scoring, recap statistics and awards | [match-achievements](../../../openspec/specs/roachlike/match-achievements/spec.md) | [Achievements and predictions change](changes/archive/2026-11-08-spec-match-achievements-and-predictions/proposal.md) |
| Rules help and first-turn hints | [onboarding](../../../openspec/specs/roachlike/onboarding/spec.md) | [Presentation, audio and onboarding change](changes/archive/2026-11-08-spec-visual-presentation-onboarding-and/proposal.md) |
| Table, themes, icons and game history | [visual-presentation](../../../openspec/specs/roachlike/visual-presentation/spec.md) | [Presentation, audio and onboarding change](changes/archive/2026-11-08-spec-visual-presentation-onboarding-and/proposal.md), [later player-icon change](changes/archive/2026-11-14-player-icon-style-should-stay-with-new-g/proposal.md) |
| In-game sound | [game-audio](../../../openspec/specs/roachlike/game-audio/spec.md) | [Presentation, audio and onboarding change](changes/archive/2026-11-08-spec-visual-presentation-onboarding-and/proposal.md), [later volume-control change](changes/archive/2026-11-14-sound-toggle-doesnt-work-on-opera-in-win/proposal.md) |
| Lobby, room membership and rematch | [rooms](../../../openspec/specs/rooms/spec.md) | [Rooms and recovery change](changes/archive/2026-11-08-spec-rooms-identity-spectators-reconnect/proposal.md) |
| Identity, reconnect and seat credentials | [player-identity](../../../openspec/specs/player-identity/spec.md) | [Rooms and recovery change](changes/archive/2026-11-08-spec-rooms-identity-spectators-reconnect/proposal.md) |
| Saved state, recap storage and restart | [persistence](../../../openspec/specs/persistence/spec.md) | [Rooms and recovery change](changes/archive/2026-11-08-spec-rooms-identity-spectators-reconnect/proposal.md) |

## Document inventory

| Document | Role | Coverage and remaining context |
| --- | --- | --- |
| [Rules contract](../docs/rules-contract.md) | Historical rules and worked scenarios | The game-rules spec covers setup, turn commands, resolution, peek/pass eligibility and prediction submission and locking (R01–R08, R10–R11, R23 and parts of R09, R13 and R22). Scoring belongs to match-achievements. Shared room, identity and persistence specs and the game-specific departures and seat-replacement specs supersede overlapping lobby, recovery, removal and restart notes. The worked examples, outstanding product review and remaining cases (including recap information boundaries and terminal-result precedence) are retained for comparison, not acceptance evidence. |
| [Project plan](../docs/project-plan.md) | Historical decisions and rationale | Current replacements cover rules, room lifecycle, identity, departure and replacement, persistence, presentations, audio, onboarding and achievements. The [prediction section](../docs/project-plan.md#predictions-and-match-achievements) retains rationale and earlier notes; use game-rules for eligibility and locking and match-achievements for scoring. Earlier assumptions about name-derived avatars, retained rooms, sound control and next-player announcements should not override the specs. |
| [Initial information](../docs/initial-info.md) | Original mechanics and architecture blueprint | The presentation and tutorial sections overlap with visual-presentation, onboarding and game-audio. Other sections retain original design context. |
| [Computer players](../docs/computer-players.md) | Historical behavior interview and work slices | The computer-players spec replaces the implemented direction, approved first-slice decisions and first-slice acceptance criteria. The interview and deferred work remain planning context. |
| [Achievement ideas](../docs/achievement-ideas.md) | Naming history and open ideas | Match-achievements replaces the attribution and tie rules and the award table. Tone rationale, unselected ideas and open implementation notes remain historical context. |
| [Implementation backlog](../docs/implementation-backlog.md), [MVP status](../docs/mvp-status.md) | Historical work tracking and verification evidence | Preserve the earlier evidence and unresolved work separately from current specs. Standalone test results do not verify the Takahuone port. |
| [Technical plan](../docs/technical-plan.md) | Architecture rationale and external references | The current source layout is linked there; the rest retains standalone design context. |
| [Release guide](../docs/releasing.md) | Current Takahuone release and deployment procedures | Maintained outside OpenSpec alongside the [root README](../../../README.md), [agent guidelines](../../../AGENTS.md) and [operational files](../../../ops/). |
| [Sound-effects guide](../docs/elevenlabs-sound-effects.md), [audio review candidates](../docs/audio-review-candidates.json) | Audio tooling, workflow and review data | Maintained references; current in-game sound requirements belong to game-audio. See [asset credits](../SOURCES.md) for attribution and permitted use. |

For subsequent migrations, record the affected sections, their replacement specs and the change that integrated them. Preserve useful rationale and evidence; do not treat unmigrated notes or unresolved discrepancies as approved requirements. Submit requirement changes through [root OpenSpec changes](../../../openspec/changes/).
