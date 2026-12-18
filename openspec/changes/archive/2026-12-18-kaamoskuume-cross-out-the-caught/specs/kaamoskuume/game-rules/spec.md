## REMOVED Requirements

### Requirement: Who starts the next expedition
**Reason**: The same player could start every expedition.
**Migration**: Replaced by the order drawn for each expedition.

## ADDED Requirements

### Requirement: The turn order is drawn for each expedition
At the start of every expedition the server SHALL draw a new random turn order. A player who has not started an expedition of the match yet SHALL start before anyone starts a second one, and nobody SHALL start two expeditions in a row. The table SHALL list the players in the turn order, the starter first.

#### Scenario: Three players
- **WHEN** a match of three players is played to its end
- **THEN** each of them has started one expedition

#### Scenario: Two players
- **WHEN** a match of two players is played to its end
- **THEN** the starter changes for every expedition

#### Scenario: The player list
- **WHEN** a new expedition starts
- **THEN** the player in turn is first on the list, whatever the order of the lobby was
