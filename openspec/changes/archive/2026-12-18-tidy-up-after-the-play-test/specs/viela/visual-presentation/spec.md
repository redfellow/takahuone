## MODIFIED Requirements

### Requirement: Choice boxes keep a sensible width
On a wide screen each pairing box SHALL be at most about 12rem wide and the row of boxes SHALL be centred, so a box never stretches across the turn panel. On a phone the boxes SHALL share the panel's width. A pub's name SHALL stay inside its box; when the boxes do not fit side by side, the last one SHALL go to the next row.

#### Scenario: Wide desktop
- **WHEN** the turn panel is 900 pixels wide
- **THEN** the three boxes are centred and none is wider than 12rem
