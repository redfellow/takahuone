# Vielä yhdet player looks

## ADDED Requirements

### Requirement: Saved profile coaster
Vielä yhdet SHALL apply a signed-in player's preferred built-in portrait or custom art when assigning their initial room coaster. The coaster SHALL use the player's room colour. If the preferred built-in portrait is occupied or the custom art is unavailable, the game SHALL provide a free built-in portrait without changing the saved preference.

#### Scenario: Custom coaster at the table
- **WHEN** a signed-in player who selected their uploaded art takes a seat in a new room
- **THEN** their coaster, seat panel and regular pubs show that art in their room colour

#### Scenario: Occupied portrait
- **WHEN** a seated player already holds a joining player's preferred built-in portrait
- **THEN** the new player receives a free portrait and keeps their profile preference

## MODIFIED Requirements

### Requirement: Player colour and gentleman coaster
Joining members SHALL get a colour and a built-in fallback portrait (Härvääjä, Kiltti, Tilasto, Murre, Lurkki, Viilaaja, Nippeli, Pamppu, Minttu, Buttmuncher, Kisse, Tuhtikki, Sandels, Hattu, Jansu, Pöntti, Zoolie, Matrixx, Karva, Olot, Laura). Both SHALL last for the room, including rematches. Seated players SHALL have distinct colours and fallback portraits. On clashes, give the player who sits a free one. Coasters, pubs and seat panels SHALL show the colour and chosen portrait or custom art.

#### Scenario: Six players
- **WHEN** six people are seated
- **THEN** each has a different colour and a different character portrait on their coasters

#### Scenario: Colour survives a rematch
- **WHEN** the host starts a rematch
- **THEN** every player keeps their colour and character portrait

### Requirement: Painted, nameless portraits
Every built-in coaster, in the picker and everywhere else, SHALL show the character's painted head framed in the player's colour; the three beer coasters (Karva, Olot and Laura) SHALL show a painted beer emblem instead. The interface SHALL identify portrait choices by number and SHALL NOT show character names to players. Only the beer coasters SHALL carry lettering in their art: one parody wordmark each, with a changed name and a redrawn emblem that SHALL NOT copy a real beer's logo.

#### Scenario: A player looks through the portraits
- **WHEN** a seated player opens the lobby portrait choices
- **THEN** each choice shows a painted head or beer emblem, and the interface shows no character name

#### Scenario: The ten additional portraits are free
- **WHEN** a seated player opens the lobby portrait choices and Minttu, Buttmuncher, Kisse, Tuhtikki, Sandels, Hattu, Jansu, Pöntti, Zoolie and Matrixx are available
- **THEN** all ten painted portraits are available as numbered choices alongside the other available characters

#### Scenario: The beer coasters are free
- **WHEN** a seated player opens the lobby portrait choices and Karva, Olot and Laura are available
- **THEN** all three beer coasters are available as numbered choices alongside the other available characters

#### Scenario: The beer coasters come last
- **WHEN** a seated player opens the lobby portrait choices
- **THEN** Karva, Olot and Laura are choices 19, 20 and 21, and every earlier choice keeps its number
