# game-hosting Specification

## Purpose

Lets one server host several games in rooms that behave the same way, while each game keeps its own rules, lobby choices and hidden information.

## Requirements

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

### Requirement: Commands belong to the room's game
The server SHALL check every game action and game-specific lobby choice against the room's own game. An action that the game does not define SHALL be rejected without changing the room.

#### Scenario: Action from another game
- **WHEN** a member sends an action that only a different game defines
- **THEN** the command is rejected and the room is unchanged

### Requirement: Views are made per person
The server SHALL send each member a view of the match that the game has prepared for that person. Information the game withholds from a person SHALL NOT be present in anything the server sends them.

#### Scenario: Game with hidden information
- **WHEN** a game withholds one player's hand from the others
- **THEN** the data sent to the other players and to spectators does not contain that hand

#### Scenario: Game with an open board
- **WHEN** a Vielä yhdet match is running
- **THEN** players and spectators all receive the full board

### Requirement: The game sets the table size
The fewest and most seated players SHALL come from the room's game. Seating, the ready countdown and rematches SHALL use those limits.

#### Scenario: Full table
- **WHEN** a person joins a lobby that already seats the game's highest number of players
- **THEN** they join as a spectator

### Requirement: Rooms of a missing game are discarded
On startup, a stored room whose game the server no longer hosts SHALL be discarded and logged. Other rooms SHALL be restored normally.

#### Scenario: A game was taken out
- **WHEN** the server starts with one room for a game it no longer hosts and one Vielä yhdet room
- **THEN** the first room's link reports that the room was not found and the second room is restored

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

### Requirement: Each game sets the pace of its computer players
A game with computer players SHALL be able to set how long they wait before each action. A game that sets nothing SHALL use 4300 milliseconds. A pace set for the whole deployment with `TAKAHUONE_COMPUTER_DELAY_MS` SHALL apply to every game instead. A game SHALL also be able to name a moment before which its computer players take no turn. That moment SHALL hold whatever the pace is, also when it moves later while a computer is already waiting. It SHALL NOT hold back optional actions out of turn.

#### Scenario: A quicker game
- **WHEN** a game sets a shorter wait and the deployment sets none
- **THEN** that game's computer players use the shorter wait and the other games' computer players keep theirs

#### Scenario: Deployment setting
- **WHEN** the deployment sets `TAKAHUONE_COMPUTER_DELAY_MS`
- **THEN** the computer players of every game wait that long

#### Scenario: A turn that must wait
- **WHEN** a game names a moment later than the computer's pace would give
- **THEN** the computer takes its turn at that moment or after it, and the match does not stop

### Requirement: Quick rules in the lobby
A game SHALL be able to give its rules in a few lines, which the lobby shows to everyone in a section that can be collapsed. The section SHALL be open on a person's first visit to the game's lobby in that browser, and collapsed after that and for those who have played the game to its end.

#### Scenario: First time
- **WHEN** a person who has not played the game enters its lobby for the first time
- **THEN** the quick rules are open

#### Scenario: Second visit
- **WHEN** a person who has seen the open rules returns to the lobby
- **THEN** the quick rules are collapsed, so the players and the characters come first

#### Scenario: Played before
- **WHEN** a person returns to the lobby after a finished match in which they had a seat
- **THEN** the quick rules are collapsed, and the person can open them

### Requirement: Tutorial during a match
A game SHALL be able to offer a tutorial that explains it during the match, one lesson at a time. The quick rules and the rules dialog SHALL then have a checkbox for it, which each person sets for themselves in their browser. Until they choose, it SHALL be on for those who have not played the game to its end and off for others.

#### Scenario: One learner at the table
- **WHEN** one player has the tutorial on and another has it off
- **THEN** only the first one sees lessons, and the match goes on at the same pace for both

### Requirement: Lessons stay out of the way
A lesson SHALL stay until it is dismissed, except that a lesson about a choice SHALL go away when the choice has been made. A lesson SHALL be shown at most once in a match, also after the page is reloaded. Lessons SHALL NOT make other people wait or send anything to the server.

#### Scenario: Stopping the tutorial
- **WHEN** a player stops the tutorial from a lesson
- **THEN** no more lessons are shown, and the choice is remembered in that browser

### Requirement: The player in turn is called
When the match starts to wait for a player in any game, their whole window SHALL flash softly in the game's accent colour and a short sound SHALL play, once the previous player's turn has been played out on their screen. If the player then shows no sign of life for 12 seconds, the flash and the sound SHALL come again, and after that every 15 seconds, at most four times in a turn. Moving the pointer, a touch, scrolling or a key SHALL start the wait over. Other people SHALL NOT see or hear the call. The flash SHALL NOT take clicks. With reduced motion only the edge of the window SHALL light up, without pulsing. The sound SHALL follow the game's volume setting.

#### Scenario: The turn begins
- **WHEN** the turn passes to a player
- **THEN** their window flashes and they hear the sound, and nobody else's window flashes

#### Scenario: Staring at the screen
- **WHEN** the player in turn does not touch anything for 12 seconds
- **THEN** the window flashes and the sound plays again

#### Scenario: Thinking with a hand on the mouse
- **WHEN** the player in turn keeps moving the pointer
- **THEN** they are not called again

#### Scenario: Several choices in one turn
- **WHEN** a player has to make another choice in the same turn
- **THEN** the turn's opening call is not repeated
