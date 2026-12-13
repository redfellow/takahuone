# Spec Delta

## ADDED Requirements

### Requirement: Recap under the final board
At match end, "Illan tilastot" SHALL show below the final board and turn panel, spanning the table's full width, with the players' rows side by side where space allows. The side panel SHALL keep the players and the log. This supersedes "beside the outcome" in "Night recap at match end" of `add-game-feel`.

#### Scenario: Desktop recap
- **WHEN** a match ends on a desktop window
- **THEN** the recap sits under the final board across the table's width, not in the side panel

#### Scenario: Phone recap
- **WHEN** a match ends on a 375 px wide screen
- **THEN** the recap follows the final board in one column, each player's row full width
