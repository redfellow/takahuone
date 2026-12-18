# sauna/player-looks Specification

## Purpose

Gives every player a colour and a character, so that they can be told apart at the table and in the lobby.

## ADDED Requirements

### Requirement: Every player has a look of their own
Each member SHALL get a colour and a character from the group's shared set when they join, starting from the character or coaster saved in their profile when it is free. No two seated players SHALL share a colour or a built-in character. A player who sits down with a look that clashes SHALL get a free one.

#### Scenario: Six seated players
- **WHEN** six people are seated
- **THEN** their six colours and six characters are all different

### Requirement: Choosing a character
A seated player SHALL be able to choose any free character, or their own uploaded coaster, in the lobby. A taken character SHALL be refused. The choice SHALL NOT change anyone's readiness and SHALL NOT be possible during a match.

#### Scenario: Taken character
- **WHEN** a player chooses a character that another seated player has
- **THEN** the choice is refused with a Finnish message
