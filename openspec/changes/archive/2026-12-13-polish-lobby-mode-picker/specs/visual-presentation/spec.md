## MODIFIED Requirements

### Requirement: Drink-coloured beer
The beer that fills a lane during a turn SHALL take the colour of the active player's chosen drink, with matching foam. The selected drink tile SHALL preview that fill in the lobby. The tile and the lane marker SHALL show the chosen drink in its corresponding glass shape.

#### Scenario: Cider turn
- **WHEN** a player who chose Siideri places a pint
- **THEN** the beer in that lane is cider-coloured and the marker is a stemmed cider glass

#### Scenario: Lobby drink preview
- **WHEN** a player selects Viski in the lobby
- **THEN** its tile shows the whisky fill and tumbler

## ADDED Requirements

### Requirement: Room settings change without a flash
The lobby and table controls SHALL retain their appearance while a background or room visibility change is pending. The current background SHALL stay visible until the alternate artwork is ready to display.

#### Scenario: Bat-Signal artwork loads slowly
- **WHEN** the host enables the Bat-Signal and its artwork has yet to decode
- **THEN** the current background stays visible and the Bat-Signal appears once the artwork is ready

#### Scenario: Room visibility change is pending
- **WHEN** the host changes whether the room is listed and the server response is pending
- **THEN** the other lobby controls keep their appearance
