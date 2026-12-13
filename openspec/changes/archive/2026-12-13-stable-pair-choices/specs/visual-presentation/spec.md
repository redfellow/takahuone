## MODIFIED Requirements

### Requirement: Turn controls
The active player SHALL see "Tilaa kalja", then the roll's three pairings with their dice pairs, sums and pub names, and "Vielä yhdet!" and "Taksi!" after a move that does not win. The pairing choices SHALL replace the separate dice row. Pointing at or focusing a pairing SHALL preview its landing cells. Touch SHALL preview before a separate confirmation. Waiting viewers SHALL see the active player's name and the same dice and options without controls.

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

### Requirement: Unplayable pairs recede
In an option where one dice pair cannot be used, that pair's dice and sum SHALL be clearly fainter than the playable pair, while staying readable. In place of its pub name the pair SHALL give a short Finnish reason: the pub is already someone's regular pub, the pint is already on the last round, or no free pint is left.

#### Scenario: Half-usable option
- **WHEN** an option uses 8 for Tavara-asema but its 5 cannot be played because all three pints are in other pubs
- **THEN** the 5 pair is visibly fainter than the Tavara-asema pair
- **AND** it reads "Ei vapaata tuoppia" instead of a pub name

## ADDED Requirements

### Requirement: Pairings keep their places
Every roll SHALL show three pairing boxes, one per way to split the dice, in the same order. A pairing with no legal move SHALL stay visible, greyed out and unselectable, with each pair's reason. A pairing whose sums can each be played alone, but not together, SHALL offer both sums as separate picks within its box. Pairings that lead to the same move SHALL each stay selectable and make that move.

#### Scenario: Blocked pairing stays
- **WHEN** a seat has pints in 5, 7 and 9 and rolls 2, 3, 4 and 5
- **THEN** three boxes show 5+9, 6+8 and 7+7, and the 6+8 box is greyed out with "Ei vapaata tuoppia" and cannot be chosen

#### Scenario: Either sum but not both
- **WHEN** a seat has one free pint, no pint in 5 or 9, and a pairing is (5, 9)
- **THEN** that pairing's box offers 5 and 9 as two separate picks

### Requirement: Choice boxes keep a sensible width
On a wide screen each pairing box SHALL be at most about 12rem wide and the row of boxes SHALL be centred, so a box never stretches across the turn panel. On a phone the boxes SHALL share the panel's width.

#### Scenario: Wide desktop
- **WHEN** the turn panel is 900 pixels wide
- **THEN** the three boxes are centred and none is wider than 12rem

### Requirement: Unreachable lanes dim
Once the active player has all three pints in play, every lane without one of their pints, other than a claimed lane, SHALL be dimmed slightly, staying readable, for every viewer until the turn ends.

#### Scenario: Three pints in play
- **WHEN** the active player has pints in 5, 7 and 9
- **THEN** the other unclaimed lanes are slightly dimmed and lanes 5, 7 and 9 are not
