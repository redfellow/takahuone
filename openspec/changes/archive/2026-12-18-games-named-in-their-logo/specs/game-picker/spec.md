## MODIFIED Requirements

### Requirement: Games in their own look
Wherever the landing page names a game, in the picker and in the list of open rooms, it SHALL show the game's icon and write its name in the game's own font and colours on the game's own background. A game whose logo has drawn letters MAY show a picture of those letters in place of the name in a font. The name SHALL stay readable to screen readers.

#### Scenario: Find a table at a glance
- **WHEN** a person looks at open rooms of two games
- **THEN** each room has a badge with its game's icon, lettering and colours, and the two badges have different backgrounds

#### Scenario: A logo with drawn letters
- **WHEN** a person looks at Vielä yhdet in the picker
- **THEN** its name is shown in the drawn letters of its logo, and a screen reader reads it as “Vielä yhdet”
