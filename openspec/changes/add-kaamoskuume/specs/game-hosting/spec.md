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
