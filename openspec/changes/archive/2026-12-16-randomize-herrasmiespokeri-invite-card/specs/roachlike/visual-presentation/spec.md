## ADDED Requirements

### Requirement: Herrasmiespokeri invite samples the cast
On each visit to the Herrasmiespokeri invite page, the foreground sample card SHALL be chosen at random from the theme's eight characters and SHALL advance to the next character in card order every six seconds, wrapping after the last card. The portrait, name and ordinal SHALL describe the chosen character. Murre's caption SHALL read “Epäilyttävä karvakorva” and his stamp SHALL read “100% Nakin perään” in green.

#### Scenario: An invited player previews a card
- **WHEN** a visitor opens a Herrasmiespokeri invite
- **THEN** one of the eight characters is chosen at random as the first featured card

#### Scenario: An invited player sees the next card
- **WHEN** the visitor stays on the Herrasmiespokeri invite page for another six seconds
- **THEN** the next character's portrait, name, ordinal and stamp appear with a 250 millisecond crossfade while preserving the join form
- **AND** the first card follows the last card
- **AND** visitors who prefer reduced motion see the next card immediately
