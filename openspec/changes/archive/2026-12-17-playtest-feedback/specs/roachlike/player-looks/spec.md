# roachlike/player-looks Specification Delta

## Purpose

Gives every Örkkipokka player one of the group's painted coasters in a colour of their own, so that people recognise each other at the table.

## ADDED Requirements

### Requirement: A coaster for each player
Each member SHALL get a coaster when they join: one of the twenty-one character portraits in a ring of the player's colour. No two seated players SHALL share a portrait or a colour; a person who sits while theirs is taken SHALL get a free one. The characters that are also cards of Herrasmiespokeri SHALL be given out only after the others. The coaster SHALL be kept across rematches, reconnects and server restarts, and the lobby and the table SHALL show it.

#### Scenario: Six players
- **WHEN** six people are seated
- **THEN** each has a different portrait and a different colour

#### Scenario: Coaster survives a new game
- **WHEN** a match ends and a new game starts in the same room
- **THEN** every player has the same coaster as before

#### Scenario: A room from before the coasters
- **WHEN** the server restores a room whose members had drawn icons
- **THEN** each member has a coaster and the room works as before

### Requirement: Choosing a coaster in the lobby
A seated lobby player SHALL be able to choose any portrait that no other seated player has. The colour SHALL stay the same. Portraits SHALL be told apart by number, and their names SHALL NOT be shown to players.

#### Scenario: Choosing a free portrait
- **WHEN** a player chooses a free portrait in the lobby
- **THEN** everyone sees it as theirs, and the other seated players can no longer choose it

#### Scenario: Two want the same one
- **WHEN** a player chooses a portrait that another seated player already has
- **THEN** the server refuses with a Finnish error

#### Scenario: During a match
- **WHEN** a match is running or the person is a spectator
- **THEN** no choice is offered, and the server refuses one
