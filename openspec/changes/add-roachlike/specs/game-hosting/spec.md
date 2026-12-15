# Spec Delta

## MODIFIED Requirements

### Requirement: A room plays one game
Every room SHALL record the game it plays, chosen when the room is created. `POST /api/rooms` SHALL require a game identifier and SHALL reject a missing one or one the server does not host.

#### Scenario: Create a room for a game
- **WHEN** a client creates a room and names a hosted game
- **THEN** the room plays that game and every member's view names it

#### Scenario: Unknown game
- **WHEN** a client creates a room and names a game the server does not host
- **THEN** the request fails with a Finnish error and no room is created

#### Scenario: Missing game
- **WHEN** a client creates a room without naming a game
- **THEN** the request fails with a Finnish error and no room is created

## ADDED Requirements

### Requirement: A room shows its look before joining
`GET /api/rooms/:id` SHALL return the room's game and whatever public look that game shares, such as a theme. It SHALL NOT return members, the match or anything private.

#### Scenario: Themed join page
- **WHEN** a person opens the link of a roachlike room whose host chose Herrasmiespokeri
- **THEN** the join page is shown in that theme before they enter a name

### Requirement: Computer players only where supported
The host SHALL be able to add computer players only in a room whose game supports them. In other rooms the control SHALL NOT be shown and the command SHALL be rejected.

#### Scenario: Game without computer players
- **WHEN** the host of a Vielä yhdet room sends a command to add a computer player
- **THEN** it is rejected and the room is unchanged
