## ADDED Requirements

### Requirement: Ready button in sight
In the lobby of every game, the button for readying up and the countdown to the start SHALL stay on screen while the player scrolls the players, characters and other choices, on desktop and on phones.

#### Scenario: Long lobby on a laptop
- **WHEN** a seated player opens a lobby that is taller than a 1280×720 window
- **THEN** "Olen valmis" is visible without scrolling

#### Scenario: Countdown at the top of the page
- **WHEN** the countdown starts while a phone player is at the top of the lobby
- **THEN** the countdown is visible without scrolling

## MODIFIED Requirements

### Requirement: Open room listing
New rooms SHALL be open. `GET /api/rooms/open` SHALL list open rooms where at least one person is online, most recently active first, each with its game, the host name, seated count, spectator count and whether a match is playing. Only the host SHALL change visibility, and only in the lobby. A room that is private, or that everyone has left without closing, SHALL still be joinable by its link.

#### Scenario: Host makes the lobby private
- **WHEN** the host sets the room private in the lobby
- **THEN** the room disappears from the open list but its link still joins

#### Scenario: The list names the game
- **WHEN** a client asks for the open rooms while a roachlike room is open
- **THEN** that room's entry names roachlike as its game

#### Scenario: Everyone has gone
- **WHEN** the last person online at an open table closes the browser, and only computer players or offline members remain
- **THEN** the room is not listed until a person is online there again
