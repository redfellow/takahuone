## MODIFIED Requirements

### Requirement: Responsive layout
The table SHALL be usable on desktop and portrait phone screens from 360 px wide without horizontal page scrolling. On phones, the turn controls SHALL stay reachable without scrolling past the board. A phone held sideways SHALL show the turn controls beside the board, with the whole board on screen. The table SHALL use the full window width, and the board's rounds SHALL grow with the window height, within limits, so that on desktop the board and the turn controls fill the window without page scrolling. On screens larger than about 2000×1100 px everything on the table SHALL grow with the window, up to 1.4 times.

#### Scenario: Phone portrait
- **WHEN** the match is shown at 375×812
- **THEN** the whole board, the dice and the active controls are usable without horizontal scrolling

#### Scenario: Phone sideways
- **WHEN** the match is shown on an 844×390 touch screen
- **THEN** the whole board is on screen and the turn controls stand beside it

#### Scenario: Tall desktop window
- **WHEN** the match is shown in a 1480×1100 window
- **THEN** the rounds are taller than at 1280×800 and the board and turn controls still fit without page scrolling

#### Scenario: Big screen
- **WHEN** the match is shown in a 2800×1400 window
- **THEN** the signs, pairings, texts and side panel are 1.4 times as large, and the board and turn controls still fit without page scrolling
