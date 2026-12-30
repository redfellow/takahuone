## MODIFIED Requirements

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
