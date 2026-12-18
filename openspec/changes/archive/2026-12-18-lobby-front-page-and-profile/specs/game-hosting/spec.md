## MODIFIED Requirements

### Requirement: Quick rules in the lobby
A game SHALL be able to give its rules in a few lines, which the lobby shows to everyone in a section that can be collapsed. The section SHALL be open on a person's first visit to the game's lobby in that browser, and collapsed after that and for those who have played the game to its end.

#### Scenario: First time
- **WHEN** a person who has not played the game enters its lobby for the first time
- **THEN** the quick rules are open

#### Scenario: Second visit
- **WHEN** a person who has seen the open rules returns to the lobby
- **THEN** the quick rules are collapsed, so the players and the characters come first

#### Scenario: Played before
- **WHEN** a person returns to the lobby after a finished match in which they had a seat
- **THEN** the quick rules are collapsed, and the person can open them
