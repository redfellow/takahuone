## MODIFIED Requirements

### Requirement: Player colour and gentleman coaster
Each member SHALL get a player colour and one of eighteen character portraits (Härvääjä, Kiltti, Tilasto, Murre, Lurkki, Viilaaja, Nippeli, Pamppu, Minttu, Buttmuncher, Kisse, Tuhtikki, Sandels, Hattu, Jansu, Pöntti, Zoolie, Matrixx) when they join, kept for the life of the room including rematches. No two seated players SHALL share a colour or a character portrait; a person who sits while theirs is taken SHALL get a free one. Their coasters, regular pubs and seat panel SHALL show both.

#### Scenario: Six players
- **WHEN** six people are seated
- **THEN** each has a different colour and a different character portrait on their coasters

#### Scenario: Colour survives a rematch
- **WHEN** the host starts a rematch
- **THEN** every player keeps their colour and character portrait

### Requirement: Painted, nameless portraits

Every coaster, in the picker and everywhere else, SHALL show the character's painted head framed in the player's colour. The interface SHALL identify portrait choices by number and SHALL NOT show character names to players.

#### Scenario: A player looks through the portraits
- **WHEN** a seated player opens the lobby portrait choices
- **THEN** each choice shows a painted head and no character name

#### Scenario: The ten additional portraits are free
- **WHEN** a seated player opens the lobby portrait choices and Minttu, Buttmuncher, Kisse, Tuhtikki, Sandels, Hattu, Jansu, Pöntti, Zoolie and Matrixx are available
- **THEN** all ten painted portraits are available as numbered choices alongside the other available characters
