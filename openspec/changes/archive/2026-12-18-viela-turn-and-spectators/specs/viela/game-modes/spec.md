## REMOVED Requirements

### Requirement: Tukos blocks the taxi
**Reason**: Refusing the taxi only slowed the night down. The mode now lets every taxi through and makes it cost a round where the place is taken.
**Migration**: None. A running match in the mode follows the new rule from its next taxi.

## ADDED Requirements

### Requirement: A taken place costs a round in Varattu pöytä
In *Varattu pöytä* a taxi SHALL always be accepted when the classic rules accept it. When a taxi, or a choice that wins the match, banks a pint on a round that holds another non-removed player's coaster in the same pub, the player's coaster SHALL land one round lower, and the others' coasters SHALL stay where they are. From the first round nothing SHALL be banked in that pub. A pint SHALL slip only one round, also when the round below is taken. While a taxi would cost a round, the player in turn SHALL be told so beside the buttons. Everyone SHALL see the coaster slip, and the taxi pop-up and the log SHALL name the pubs.

#### Scenario: Taxi from a taken round
- **WHEN** in *Varattu pöytä* a player's pint is on round 4 of pub 6 where another player's coaster also stands on round 4, and the player takes a taxi
- **THEN** the player's coaster is on round 3 and the other player's coaster stays on round 4

#### Scenario: Taken first round
- **WHEN** the taken round is the first one
- **THEN** the player gets no coaster in that pub

#### Scenario: The round below is taken too
- **WHEN** a pint slips from round 5 to round 4, where a third player's coaster stands
- **THEN** both coasters are on round 4

#### Scenario: Moving past keeps everything
- **WHEN** the player rolls again, moves the pint to round 5 and takes a taxi
- **THEN** the player's coaster is on round 5

#### Scenario: Other modes
- **WHEN** the same taxi is taken in *Perinteinen*
- **THEN** both coasters are on round 4
