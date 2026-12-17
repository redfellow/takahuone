# roachlike/player-looks Specification

## Purpose

Gives every Örkkipokka player one of the group's painted coasters in a colour of their own, so that people recognise each other at the table.

## Requirements

### Requirement: A coaster for each player
Each member SHALL get a coaster when they join: a built-in portrait or the player's selected custom art in a ring of the player's colour. No two seated players SHALL share a built-in portrait or a colour; a person who sits while theirs is taken SHALL get a free one. The characters that are also cards of Herrasmiespokeri SHALL be given out only after the others. The coaster SHALL be kept across rematches, reconnects and server restarts, and the lobby and the table SHALL show it.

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

### Requirement: Saved profile coaster
Roachlike SHALL apply a signed-in player's preferred built-in portrait or custom art when assigning their initial room coaster. The coaster SHALL use the player's room colour. If the preferred built-in portrait is occupied or the custom art is unavailable, the game SHALL provide a free built-in portrait without changing the saved preference.

#### Scenario: Custom coaster at the table
- **WHEN** a signed-in player who selected their uploaded art takes a seat in a new room
- **THEN** the lobby and table show that art in their room colour

#### Scenario: Occupied portrait
- **WHEN** a seated player already holds a joining player's preferred built-in portrait
- **THEN** the new player receives a free portrait and keeps their profile preference
