# Kaamoskuume player looks

## ADDED Requirements

### Requirement: Saved profile look
Kaamoskuume SHALL apply a signed-in player's preferred built-in character or custom art when assigning their initial room look. Custom art SHALL appear as the player badge in the lobby and match while the built-in character remains visible on the trail. If the preferred character is occupied or the custom art is unavailable, the game SHALL provide a free built-in look without changing the saved preference.

#### Scenario: Custom player badge
- **WHEN** a signed-in player who selected their uploaded art takes a seat in a new room
- **THEN** the lobby and match show their badge in their room colour and the trail still displays a prospector

#### Scenario: Occupied character
- **WHEN** a seated player already holds a joining player's preferred built-in character
- **THEN** the new player receives a free character and keeps their profile preference

## MODIFIED Requirements

### Requirement: Every player has a look of their own
Each member SHALL get a colour and a character from the group's own set when they join. A player with custom artwork SHALL also receive the custom badge described below. No two seated players SHALL share a colour or a character. A player who sits down with a look that clashes SHALL get a free one.

#### Scenario: Six seated players
- **WHEN** six people are seated
- **THEN** their six colours and six characters are all different

#### Scenario: Clash on sitting down
- **WHEN** a spectator sits down and a seated player already has their character
- **THEN** the person who sat down gets a free character
