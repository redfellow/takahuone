## ADDED Requirements

### Requirement: The table fills the window
In a window with room for two columns, the table SHALL use the full width and height of the window, with the landscape taking the space that the torches, the side panel and the turn controls leave. The landscape SHALL keep its height from turn to turn, except while a player chooses the order of burial. A list of prospectors that does not fit beside the landscape SHALL scroll there without making the page longer. On screens larger than about 2000×1100 px everything on the table SHALL grow with the window, up to 1.4 times.

#### Scenario: Laptop window
- **WHEN** a match is shown in a 1870×930 window
- **THEN** the table is as wide as the window, its turn controls are on screen and the page does not scroll

#### Scenario: Big screen
- **WHEN** a match is shown in a 2800×1400 window
- **THEN** the texts, the panels and the landscape are 1.4 times as large, and the page does not scroll

## MODIFIED Requirements

### Requirement: Playable on a phone
On a phone-sized screen the landscape, the torches and the current choices SHALL fit the width of the screen without sideways scrolling, and the choices SHALL stay on screen while it is the viewer's turn. A phone held sideways SHALL show the turn controls beside the landscape.

#### Scenario: Phone in portrait
- **WHEN** a player takes their turn on a 390 px wide screen
- **THEN** the page does not scroll sideways and the buttons for their choices are visible

#### Scenario: Phone sideways
- **WHEN** a match is shown on an 844×390 screen
- **THEN** the turn controls stand beside the landscape and do not cover it
