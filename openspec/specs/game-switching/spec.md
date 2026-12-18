# game-switching Specification

## Purpose

Lets a group move from one game to another in the same room, without a new link and without losing what they had set up.

## Requirements

### Requirement: Host changes the game in the lobby
The host SHALL be able to change the room's game to any other hosted game while the room is in the lobby. The server SHALL reject the change from anyone else, and whenever a match exists, including one that has ended.

#### Scenario: Host picks another game
- **WHEN** the host changes a Vielä yhdet lobby to roachlike
- **THEN** every member sees roachlike's lobby without reloading the page or joining again

#### Scenario: Not the host
- **WHEN** a member who is not the host sends a game change
- **THEN** the command is rejected and the game stays the same

#### Scenario: Match not cleared
- **WHEN** the host sends a game change while a match is running or its recap is showing
- **THEN** the command is rejected and the match is unchanged

### Requirement: The room survives the change
Changing the game SHALL keep the room's link, members, host, visibility and seat order. The open-room list SHALL show the new game.

#### Scenario: Same link
- **WHEN** a friend opens the room's original link after the game has changed
- **THEN** they reach the same room and see the new game's join page

### Requirement: Everyone readies up again
Changing the game SHALL clear every person's ready mark and stop a running countdown. A ready mark sent while the player still saw the previous game SHALL be refused.

#### Scenario: Change during the countdown
- **WHEN** the host changes the game while the countdown is running
- **THEN** the countdown stops and no person is ready

#### Scenario: Late ready
- **WHEN** a player taps ready for Vielä yhdet and the host's change to roachlike reaches the server first
- **THEN** the ready mark is refused and the player is not ready

### Requirement: Seats fit the new game
If the new game does not support computer players, they SHALL leave the room. If more people remain seated than the new game allows, those who sat down last SHALL become spectators. A notice SHALL tell the room when either happens.

#### Scenario: Computers leave
- **WHEN** the host changes a roachlike lobby with two computer players to Vielä yhdet
- **THEN** both computer players are gone, the people keep their seats and a notice says so

#### Scenario: Smaller table
- **WHEN** six people are seated and the host changes to a game for at most four
- **THEN** the first four keep their seats and the last two become spectators

### Requirement: Each game's choices are kept
The room SHALL keep each game's lobby choices, player looks and match history while another game is chosen, including across a server restart. They SHALL apply again when the host changes back. A person who has no look in the new game SHALL get one as if they had just joined.

#### Scenario: There and back
- **WHEN** the host changes from Vielä yhdet to roachlike and later back
- **THEN** every player has the portrait and drink they had before, and the mode is the same

#### Scenario: Newcomer in between
- **WHEN** a person joins while the room plays roachlike and the host then changes to Vielä yhdet
- **THEN** that person gets a free colour and portrait

### Requirement: The change is confirmed when it costs something
The host SHALL be asked to confirm the change when it would remove computer players or seats. Otherwise it SHALL happen at once.

#### Scenario: Nothing to lose
- **WHEN** the host of a lobby with three people picks a game that seats them all
- **THEN** the game changes without a question

### Requirement: Choices in their own look
The dialog for changing the game SHALL show each game with its icon and with its name in the game's own font and colours on the game's own background. A game whose logo has drawn letters MAY show a picture of those letters in place of the name in a font.

#### Scenario: Host opens the dialog
- **WHEN** the host of a Vielä yhdet lobby opens the dialog
- **THEN** the other games are shown in their own looks, not in that of Vielä yhdet
