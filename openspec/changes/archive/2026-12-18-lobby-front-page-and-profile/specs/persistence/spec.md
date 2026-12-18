## MODIFIED Requirements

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
