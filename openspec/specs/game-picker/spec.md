# game-picker Specification

## Purpose

Gives Takahuone one front door where friends choose what to play, start a room for it, or join a room that is already open.

## Requirements

### Requirement: Choose a game on the landing page
The landing page SHALL present every hosted game with its name, a one-line Finnish description and its number of players. Creating a room SHALL require a chosen game. The browser SHALL remember the last game chosen and preselect it on the next visit.

#### Scenario: Start a room
- **WHEN** a person chooses a game on the landing page and creates a room
- **THEN** they arrive in a new room that plays that game

#### Scenario: Returning visitor
- **WHEN** a person who last chose Vielä yhdet opens the landing page again
- **THEN** Vielä yhdet is already chosen

### Requirement: Open rooms of every game
The landing page SHALL list the open rooms of all games together and SHALL show which game each one plays.

#### Scenario: Two games under way
- **WHEN** one open room plays Vielä yhdet and another plays roachlike
- **THEN** both are listed and each shows its game's name

### Requirement: Invite links skip the choice
An invite link SHALL open its room's join page directly, in the style of the room's game and without asking for a game.

#### Scenario: Friend follows a link
- **WHEN** a person opens the link of a roachlike room
- **THEN** they see roachlike's look and are asked only for their name

### Requirement: One name for all games
The browser SHALL remember a person's name across games and fill it in when they create or join a room.

#### Scenario: Same person, other game
- **WHEN** a person who played Vielä yhdet as "Reiska" opens a roachlike room's link
- **THEN** the name field already holds "Reiska"

### Requirement: Repository link in the landing header
The Takahuone landing header SHALL show a GitHub link with the GitHub mark and the label “GitHub”. It SHALL lead to the Takahuone repository.

#### Scenario: Find the repository
- **WHEN** a visitor opens the Takahuone landing page
- **THEN** the header provides a link to the Takahuone repository on GitHub

### Requirement: Games in their own look
Wherever the landing page names a game, in the picker and in the list of open rooms, it SHALL show the game's icon and write its name in the game's own font and colours on the game's own background. A game whose logo has drawn letters MAY show a picture of those letters in place of the name in a font. The name SHALL stay readable to screen readers.

#### Scenario: Find a table at a glance
- **WHEN** a person looks at open rooms of two games
- **THEN** each room has a badge with its game's icon, lettering and colours, and the two badges have different backgrounds

#### Scenario: A logo with drawn letters
- **WHEN** a person looks at Vielä yhdet in the picker
- **THEN** its name is shown in the drawn letters of its logo, and a screen reader reads it as “Vielä yhdet”

### Requirement: Landing page fits the screen
On a laptop the landing page SHALL show the games in two columns and the whole form for a new room without scrolling. On big screens the page SHALL grow like the games' tables, up to 1.4 times.

#### Scenario: Laptop
- **WHEN** a person opens the landing page in a window of 1440 × 800 pixels
- **THEN** every game stands in one of two columns and the button that creates the room is in sight

### Requirement: Signed-in player on the landing page
The landing header's link to the profile SHALL show a signed-in player's default name, and their default character or own coaster when they have chosen one.

#### Scenario: Own coaster in the header
- **WHEN** a signed-in player whose default look is their own coaster opens the landing page
- **THEN** the link to the profile shows that coaster and their name
