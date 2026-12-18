# persistence Specification

## Purpose

Makes every accepted action durable so that retries, reconnects and server restarts never lose, repeat or re-roll game progress.

## Requirements

### Requirement: Durable commits
Each room state SHALL be stored in SQLite in WAL mode with synchronous FULL, together with the command receipt in one transaction, before the command is acknowledged or broadcast. If the commit fails, the state SHALL roll back and the command SHALL fail.

#### Scenario: Roll is committed first
- **WHEN** a roll is accepted
- **THEN** its dice are stored before any client sees them

### Requirement: Duplicate and stale commands
A repeated command ID from the same person SHALL be acknowledged without being applied again. A command carrying a stale room revision SHALL be rejected with the current state sent back, except those that mean the same whatever else changed: leaving, closing the lobby, choices that concern only the sender, such as their own ready mark or look, and the host's ending the match, returning to the lobby and removing a named person. Each game SHALL name which of its lobby choices are of that kind.

#### Scenario: Double-click roll
- **WHEN** the same roll command arrives twice
- **THEN** the dice are rolled once

#### Scenario: Stale choice
- **WHEN** a choice is sent for a revision that is no longer current
- **THEN** it is rejected and the sender receives the current state

#### Scenario: The table goes on during the host's question
- **WHEN** the host is asked whether to return to the lobby, others play or arrive meanwhile, and the host then confirms
- **THEN** everyone returns to the lobby

#### Scenario: Two players ready at once
- **WHEN** a player taps "Olen valmis" from a state another player's ready has just changed
- **THEN** the ready is applied and the countdown starts

#### Scenario: Two players change their looks at once
- **WHEN** a Vielä yhdet player picks a drink from a state another player's drink choice has just changed
- **THEN** both drinks are kept

### Requirement: Restart restores matches
On startup, stored rooms SHALL be restored with their game, its lobby choices and the running match exactly as last saved, without repeating any random outcome. Countdowns, human readiness and pending votes SHALL be cleared, and human connections start offline. Seated computers SHALL count as ready in a lobby and online in either phase.

#### Scenario: Restart after a roll
- **WHEN** the server restarts after a roll and before the choice
- **THEN** the same dice and options are offered to the same seat

#### Scenario: Room saved before the games were split
- **WHEN** the server starts with a room saved by Vielä yhdet before rooms recorded their game
- **THEN** it is restored as a Vielä yhdet room with the same match, mode, background and player looks

### Requirement: Room expiry
A room SHALL be deleted after 30 minutes without activity, also when everyone has disconnected from it. Disconnecting from a lobby SHALL count as activity. On startup, rooms with no members SHALL be discarded.

#### Scenario: Inactive room
- **WHEN** 30 minutes pass without activity in a room
- **THEN** the room is deleted and its link reports that the room was not found

#### Scenario: Only member comes back
- **WHEN** the only person in a lobby reloads the page or visits another page and returns within 30 minutes
- **THEN** the room, their seat and their host role are still there

#### Scenario: Lobby with history
- **WHEN** everyone disconnects from a roachlike lobby that holds the recap of an earlier match
- **THEN** the room and its recaps remain until 30 minutes pass without activity

#### Scenario: History from the previous game
- **WHEN** a room holds roachlike recaps, the host has changed it to Vielä yhdet, and everyone disconnects from the lobby
- **THEN** the room and its recaps remain until 30 minutes pass without activity

### Requirement: Optional match history
A game MAY keep match history in its lobby state. When a match ends, the room SHALL let that game record the result once, as part of saving the final match state. Returning to the lobby, starting a rematch or restarting the server SHALL NOT discard that history.

#### Scenario: Rematch then restart
- **WHEN** a game with match history starts a rematch and the server restarts
- **THEN** the earlier result remains in its lobby state
