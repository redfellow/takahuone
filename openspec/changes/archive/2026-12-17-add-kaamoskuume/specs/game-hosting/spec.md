# Spec Delta

## ADDED Requirements

### Requirement: Each game sets the pace of its computer players
A game with computer players SHALL be able to set how long they wait before each action. A game that sets nothing SHALL use 4300 milliseconds. A pace set for the whole deployment with `TAKAHUONE_COMPUTER_DELAY_MS` SHALL apply to every game instead.

#### Scenario: A quicker game
- **WHEN** a game sets a shorter wait and the deployment sets none
- **THEN** that game's computer players use the shorter wait and the other games' computer players keep theirs

#### Scenario: Deployment setting
- **WHEN** the deployment sets `TAKAHUONE_COMPUTER_DELAY_MS`
- **THEN** the computer players of every game wait that long

### Requirement: Quick rules in the lobby
A game SHALL be able to give its rules in a few lines, which the lobby shows to everyone in a section that can be collapsed. The section SHALL be open for a person who has not yet played the game to its end in that browser, and collapsed for others.

#### Scenario: First time
- **WHEN** a person who has not played the game enters its lobby
- **THEN** the quick rules are open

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
