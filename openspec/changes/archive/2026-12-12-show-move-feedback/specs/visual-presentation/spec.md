## Purpose

Present the Tampere pub-crawl board and make each confirmed turn result legible.

## ADDED Requirements

### Requirement: Confirmed move feedback

The table SHALL show confirmed advances to players and spectators with one hop and a brief tile flash per landed round when motion is enabled. The pint SHALL use a larger glass silhouette offset from the coaster center. The table SHALL identify the player and the rounds advanced per pub in a persistent Finnish result beside the turn controls.

#### Scenario: Two advances at the same pub
- **WHEN** a pairing advances one pint by two rounds
- **THEN** the intermediate round and then the destination flash as the pint lands on each, the destination is marked until the next game action, and the result names the pub and shows +2

#### Scenario: Reduced motion or refreshed table
- **WHEN** motion is reduced or a viewer opens an already settled table
- **THEN** the table shows the current position and available result immediately

#### Scenario: Result survives a new roll
- **WHEN** the current player rolls again and has a legal choice
- **THEN** the last result stays visible until a new move or turn outcome replaces it

### Requirement: Passing-out spill

When a roll has no legal move and motion is enabled, the passing player's pints SHALL visibly fail instead of advancing: each wobbles, tips over and slides down its lane to the player's coaster, or off the bottom of the board where there is none, leaving a brief beer puddle. The dice that caused it SHALL stay in view, and the "Sammuit!" moment SHALL follow once the pints have fallen. With reduced motion, the pints SHALL disappear at once and the "Sammuit!" moment SHALL show immediately.

#### Scenario: Pints spill back down
- **WHEN** a player with pints in three pubs rolls with no legal move
- **THEN** every viewer sees the three pints tip over and slide back down their lanes with the deciding dice in view, and then "Sammuit!"

#### Scenario: Reduced motion
- **WHEN** motion is reduced and a roll has no legal move
- **THEN** the pints are gone at once and "Sammuit!" shows immediately
