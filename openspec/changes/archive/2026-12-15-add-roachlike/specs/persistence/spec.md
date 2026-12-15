# Spec Delta

## MODIFIED Requirements

### Requirement: Room expiry
A room SHALL be deleted after 30 minutes without activity. A lobby without a match SHALL also be deleted when its last online member disconnects, unless its game keeps match history and the room holds some. On startup, rooms with no members SHALL be discarded.

#### Scenario: Inactive room
- **WHEN** 30 minutes pass without activity in a room
- **THEN** the room is deleted and its link reports that the room was not found

#### Scenario: Lobby with history
- **WHEN** everyone disconnects from a roachlike lobby that holds the recap of an earlier match
- **THEN** the room and its recaps remain until 30 minutes pass without activity

### Requirement: Durable commits
Each room state SHALL be stored in SQLite in WAL mode with synchronous FULL, together with the command receipt in one transaction, before the command is acknowledged or broadcast. If the commit fails, the state SHALL roll back and the command SHALL fail.

#### Scenario: Roll is committed first
- **WHEN** a roll is accepted
- **THEN** its dice are stored before any client sees them

### Requirement: Restart restores matches
On startup, stored rooms SHALL be restored with their game, its lobby choices and the running match exactly as last saved, without repeating any random outcome. Countdowns, human readiness and pending votes SHALL be cleared, and human connections start offline. Seated computers SHALL count as ready in a lobby and online in either phase.

#### Scenario: Restart after a roll
- **WHEN** the server restarts after a roll and before the choice
- **THEN** the same dice and options are offered to the same seat

#### Scenario: Room saved before the games were split
- **WHEN** the server starts with a room saved by Vielä yhdet before rooms recorded their game
- **THEN** it is restored as a Vielä yhdet room with the same match, mode, background and player looks

## ADDED Requirements

### Requirement: Optional match history
A game MAY keep match history in its lobby state. When a match ends, the room SHALL let that game record the result once, as part of saving the final match state. Returning to the lobby, starting a rematch or restarting the server SHALL NOT discard that history.

#### Scenario: Rematch then restart
- **WHEN** a game with match history starts a rematch and the server restarts
- **THEN** the earlier result remains in its lobby state
