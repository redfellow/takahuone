## MODIFIED Requirements

### Requirement: Responsive layout
The table SHALL be usable on desktop and portrait phone screens from 360 px wide without horizontal page scrolling. On phones, the turn controls SHALL stay reachable without scrolling past the board. A phone held sideways SHALL show the turn controls beside the board, with the whole board on screen. The table SHALL use the full window width, and the board's rounds SHALL grow with the window height, within limits, so that on desktop the board and the turn controls fill the window without page scrolling.

#### Scenario: Phone portrait
- **WHEN** the match is shown at 375×812
- **THEN** the whole board, the dice and the active controls are usable without horizontal scrolling

#### Scenario: Phone sideways
- **WHEN** the match is shown on an 844×390 touch screen
- **THEN** the whole board is on screen and the turn controls stand beside it

#### Scenario: Tall desktop window
- **WHEN** the match is shown in a 1480×1100 window
- **THEN** the rounds are taller than at 1280×800 and the board and turn controls still fit without page scrolling

## ADDED Requirements

### Requirement: Phone pop-ups and touch targets
On phones, upright or sideways, the pass-out, taxi and regular-pub pop-ups SHALL cover the turn panel rather than the board. The lobby's ready button SHALL stay on screen while a phone scrolls the lobby. On touch screens, buttons SHALL be at least 44 px tall.

#### Scenario: Taxi seen on a phone
- **WHEN** another player takes a taxi while a phone player waits
- **THEN** the pop-up shows inside the turn panel and the board stays uncovered

#### Scenario: Long lobby on a small phone
- **WHEN** a seated player opens the lobby on a 360×640 phone
- **THEN** "Olen valmis" is visible without scrolling
