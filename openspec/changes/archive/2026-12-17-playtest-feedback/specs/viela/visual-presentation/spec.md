# viela/visual-presentation Specification Delta

## ADDED Requirements

### Requirement: The first roll is thrown for the player
The first dice of a turn SHALL be thrown without the player doing anything, about a second and a half after the table has turned to them. Until then the player SHALL see that it is their turn. If the roll does not reach the server, it SHALL be tried again while the turn lasts.

#### Scenario: A turn begins
- **WHEN** a player's turn begins and the previous turn's animations are over
- **THEN** their dice are thrown and the pairings are offered, without a click

#### Scenario: The player is away
- **WHEN** the active player has no connection
- **THEN** no dice are thrown, and the host can skip the turn

### Requirement: Teaching Vielä yhdet
The lobby SHALL show the quick rules, and the game SHALL offer the tutorial, as `game-hosting` defines them. The lessons SHALL cover the goal, pairing the dice, choosing between another roll and a taxi, the three pints, the last round, coasters, passing out, regular pubs and what the chosen mode changes. A lesson SHALL NOT cover the options or the turn buttons.

#### Scenario: The first choice
- **WHEN** a player with the tutorial on is offered pairings for the first time in a match
- **THEN** a lesson explains how the pairs move the pints, and it goes away when they have chosen

#### Scenario: On a phone
- **WHEN** a lesson is shown on a phone
- **THEN** the pairings and the turn buttons can be used without dismissing it

## MODIFIED Requirements

### Requirement: Turn controls
The active player SHALL see the roll's three pairings with their dice pairs, sums and pub names, and "Vielä yhdet!" and "Taksi!" after a move that does not win. The pairing choices SHALL replace the separate dice row. Pointing at or focusing a pairing SHALL preview its landing cells. Touch SHALL preview before a separate confirmation. Waiting viewers SHALL see the active player's name and the same dice and options without controls.

#### Scenario: Another player's turn
- **WHEN** another player is choosing a pairing
- **THEN** the viewer sees "Vuorossa: <nimi>" and the same dice and options without controls

#### Scenario: Option shows its dice pairs
- **WHEN** the dice 3, 4, 1 and 5 are rolled and pairing 3+4 with 1+5 is legal
- **THEN** its option shows the dice 3 and 4 with "7 Plevna" and the dice 1 and 5 with "6 Telakka"
- **AND** no separate row of four dice is shown beside the options

#### Scenario: Option preview
- **WHEN** the active player focuses the option "6 ja 8"
- **THEN** the landing cells in pubs 6 and 8 are highlighted and the confirmed pints stay in place

#### Scenario: Touch preview and confirmation
- **WHEN** the active player taps a legal option
- **THEN** its landing cells are highlighted and the move awaits a separate confirmation
- **AND** tapping a different option switches the preview

#### Scenario: Preview a double
- **WHEN** the active player previews a pairing that advances one pint twice
- **THEN** the intermediate and final landing cells are both highlighted

### Requirement: Thrown dice
When motion is on, a roll SHALL show four dice thrown onto the bar top over the board, tumbling and bouncing for about one second before they settle showing the rolled faces. With reduced motion the settled dice SHALL show at once.

The dice SHALL look like solid rounded dice: lit from the bar light as they turn, with sunken pips, rolling in the direction they travel, and never showing the bar top through a die or passing through another die.

#### Scenario: Every viewer sees the throw
- **WHEN** the active player's dice are rolled and motion is on
- **THEN** players and spectators see four dice tumble on the board and settle on the faces the server rolled

#### Scenario: Solid dice in flight
- **WHEN** the throw is paused at any moment
- **THEN** every die shows rounded edges and corners, its faces are shaded by how they face the light, and no part of the bar top shows through it

#### Scenario: Reduced motion
- **WHEN** motion is reduced and the dice are rolled
- **THEN** the settled dice and the options show without a throw

### Requirement: Pass-out finishes before the next throw
On every viewer's screen, the next turn's dice throw SHALL start only after the previous turn's pass-out spill and pop-up have finished. The throw SHALL be delayed, not skipped. Until then the table SHALL stay with the player who passed out: it SHALL NOT show the next player's turn, play their turn sound or tell the result in the log before the dice have settled. A next player who sees no motion SHALL wait about as long as the others watch before their dice are thrown.

#### Scenario: Quick next roll after a pass-out
- **WHEN** a player passes out and the next player's dice are rolled before a viewer's animation is over
- **THEN** that viewer sees the spill finish before the next dice are thrown

#### Scenario: The turn changes after the blackout
- **WHEN** a player passes out and motion is on
- **THEN** the table shows their turn until the blackout ends, and only then the next player's
