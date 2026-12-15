# Spec Delta

## MODIFIED Requirements

### Requirement: Open room listing
New rooms SHALL be open. `GET /api/rooms/open` SHALL list open rooms that have members, most recently active first, each with its game, the host name, seated count, spectator count and whether a match is playing. Only the host SHALL change visibility, and only in the lobby. A private room SHALL still be joinable by its link.

#### Scenario: Host makes the lobby private
- **WHEN** the host sets the room private in the lobby
- **THEN** the room disappears from the open list but its link still joins

#### Scenario: The list names the game
- **WHEN** a client asks for the open rooms while a roachlike room is open
- **THEN** that room's entry names roachlike as its game
