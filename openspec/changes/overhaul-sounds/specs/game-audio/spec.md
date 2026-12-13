## MODIFIED Requirements

### Requirement: Event sound effects
Every viewer with sound on SHALL hear a distinct effect for each table event: dice shaken in the hand and each die landing on the table on a roll, a glass clink each time a pint moves up a round, a pour on "Vielä yhdet!", a car horn on "Taksi!", passing out, a last-call bell and a cheer on claiming a regular pub, and a bigger fanfare on crowning the Kapakkakuningas.

#### Scenario: Spectator hears a taxi
- **WHEN** sound is on for a spectator and the active player takes a taxi
- **THEN** the spectator hears the taxi effect once

#### Scenario: A double hop clinks twice
- **WHEN** a pairing moves one pint up two rounds and motion is on
- **THEN** a clink plays as the pint lands on each round

## ADDED Requirements

### Requirement: Countdown and start sounds
While the lobby counts down to a game, every viewer with sound on SHALL hear a knock on each remaining second, and a start sound when the game begins after the countdown. A cancelled countdown SHALL stop the knocks and SHALL NOT play the start sound.

#### Scenario: Everyone is ready
- **WHEN** all seated players are ready and the five-second countdown runs to the end
- **THEN** a viewer with sound on hears a knock each second, then the start sound as the game begins

#### Scenario: Countdown cancelled
- **WHEN** a player un-readies during the countdown
- **THEN** the knocks stop and no start sound plays
