# persistence Specification

## Purpose

Makes every accepted action durable so that retries, reconnects and server restarts never lose, repeat or re-roll game progress.

## Requirements

### Requirement: Durable commits
Each room state SHALL be stored in SQLite together with the command receipt in one transaction, before the command is acknowledged or broadcast. If the commit fails, the state SHALL roll back and the command SHALL fail.

#### Scenario: Roll is committed first
- **WHEN** a roll is accepted
- **THEN** its dice are stored before any client sees them

### Requirement: Duplicate and stale commands
A repeated command ID from the same person SHALL be acknowledged without being applied again. A command carrying a stale room revision SHALL be rejected with the current state sent back, except leaving, closing the lobby, and the sender's own ready, portrait and drink choices, which mean the same whatever else changed.

#### Scenario: Double-click roll
- **WHEN** the same roll command arrives twice
- **THEN** the dice are rolled once

#### Scenario: Stale choice
- **WHEN** a choice is sent for a revision that is no longer current
- **THEN** it is rejected and the sender receives the current state

#### Scenario: Two players ready at once
- **WHEN** a player taps "Olen valmis" from a state another player's ready has just changed
- **THEN** the ready is applied and the countdown starts

### Requirement: Restart restores matches
On startup, stored rooms SHALL be restored with their board, pints, last roll, options, active seat, turn log and the time of the turn's last action, without re-rolling. Countdowns and readiness SHALL be cleared, and everyone starts offline.

#### Scenario: Restart after a roll
- **WHEN** the server restarts after a roll and before the choice
- **THEN** the same dice and options are offered to the same seat

### Requirement: Room expiry
A room SHALL be deleted after 30 minutes without activity. A lobby without a match SHALL also be deleted when its last online member disconnects. On startup, rooms with no members SHALL be discarded.

#### Scenario: Inactive room
- **WHEN** 30 minutes pass without activity in a room
- **THEN** the room is deleted and its link reports that the room was not found
