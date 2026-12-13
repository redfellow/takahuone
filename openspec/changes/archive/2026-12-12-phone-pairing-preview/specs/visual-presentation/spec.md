## MODIFIED Requirements

### Requirement: Turn controls
The active player SHALL see "Tilaa kalja", then each legal pairing with its dice pairs, sums and pub names, and "Vielä yhdet!" and "Taksi!" after a move that does not win. The pairing choices SHALL replace the separate dice row. Pointing at or focusing a pairing SHALL preview its landing cells. Touch SHALL preview before a separate confirmation. Waiting viewers SHALL see the active player's name and the same dice and options without controls.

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
