# departures Specification

## Purpose

Keeps a match playable when a player drops out, goes idle or leaves for good, with the host deciding between waiting, skipping the turn, removing the player or ending the match.

## Requirements

### Requirement: Disconnection keeps the seat
A disconnect SHALL NOT pause, skip or change the match. The seat, coasters and regular pubs SHALL be kept. If it is that seat's turn, play SHALL wait for it. The person SHALL be shown offline and their lobby readiness SHALL be cleared.

#### Scenario: Active player disconnects mid-turn
- **WHEN** the active seat disconnects after rolling
- **THEN** its pints, dice and options stay as they were and play waits

### Requirement: Host skips an absent player's turn
During a match the host SHALL be able to skip the active seat's turn (Ohita vuoro) when that seat's person is offline, or when more than 60 seconds have passed since the turn's last action. Skipping SHALL remove the turn's pints without changing coasters, log the skip, and pass play to the next seat. The seat stays in the match.

#### Scenario: Idle player
- **WHEN** an online active player has not acted for 61 seconds and the host skips the turn
- **THEN** the pints are removed, the coasters are unchanged and the next seat is active

#### Scenario: Too early
- **WHEN** the host tries to skip an online active player's turn after 30 seconds
- **THEN** the command is rejected

### Requirement: Removal of offline seats
During a match only the host SHALL remove a seat, and only one whose person is offline. Removal SHALL discard that seat's pints if it is active, remove its coasters, reopen its regular pubs as empty, mark the seat removed and pass the turn on if needed. A removed seat SHALL NOT be reclaimed in that match; its person may rejoin as a spectator.

#### Scenario: Online seat
- **WHEN** the host tries to remove an online player's seat
- **THEN** the command is rejected

#### Scenario: Name join after removal
- **WHEN** the removed person joins by name during the same match
- **THEN** they join as a spectator, not into the removed seat

### Requirement: Too few players
When removal leaves fewer than two non-removed seats, the match SHALL end without a winner.

#### Scenario: Two-player removal
- **WHEN** the host removes the offline seat of a two-player match
- **THEN** the match ends with no winner

### Requirement: Host ends the match
The host SHALL be able to end a running match at any time. It SHALL end without a winner.

#### Scenario: Ending early
- **WHEN** the host ends a running match
- **THEN** the match ends without a winner and the rematch and lobby options appear
