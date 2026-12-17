# viela/player-looks Specification

## Purpose

Gives every Vielä yhdet player a distinct colour and painted portrait, and a drink of their choice, so that coasters and lanes show whose they are.

## Requirements

### Requirement: Player colour and gentleman coaster
Joining members SHALL get a colour and a built-in fallback portrait (Härvääjä, Kiltti, Tilasto, Murre, Lurkki, Viilaaja, Nippeli, Pamppu, Minttu, Buttmuncher, Kisse, Tuhtikki, Sandels, Hattu, Jansu, Pöntti, Zoolie, Matrixx, Karva, Olot, Laura). Both SHALL last for the room, including rematches. Seated players SHALL have distinct colours and fallback portraits. On clashes, give the player who sits a free one. Coasters, pubs and seat panels SHALL show the colour and chosen portrait or custom art.

#### Scenario: Six players
- **WHEN** six people are seated
- **THEN** each has a different colour and a different character portrait on their coasters

#### Scenario: Colour survives a rematch
- **WHEN** the host starts a rematch
- **THEN** every player keeps their colour and character portrait

### Requirement: Lobby portrait selection

A seated lobby player SHALL be able to choose a portrait held by no other seated player. The server SHALL keep the selected portrait on the player's room identity without changing their colour. Spectators SHALL reserve no portrait.

#### Scenario: Another seated player takes the portrait
- **WHEN** a player selects a free portrait in the lobby
- **THEN** it becomes their portrait and other seated players no longer have it among their available choices

#### Scenario: Requests compete for the same portrait
- **WHEN** two seated players try to select the same free portrait
- **THEN** only one selection succeeds and the lobby keeps distinct seated portraits

#### Scenario: A player returns
- **WHEN** a seated player reconnects or refreshes
- **THEN** their selection remains attached to their seat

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

### Requirement: Lobby drink selection
A seated lobby player SHALL be able to choose a drink from a fixed list: Lager, Tumma, Punainen, Siideri, Lonkero, Stout, Gin, Vodka and Viski. Players MAY choose the same drink. A new player SHALL start with Lager. The drink SHALL be kept on the player's room identity, survive a reconnect and a rematch, and be visible to every viewer.

#### Scenario: Choosing a drink
- **WHEN** a seated player picks Siideri in the lobby
- **THEN** their drink is Siideri for every viewer, alongside their portrait

#### Scenario: Shared drinks
- **WHEN** two seated players both pick Stout
- **THEN** both selections succeed

#### Scenario: Drinks are fixed during a match
- **WHEN** a player tries to change their drink while a match is running
- **THEN** the server refuses with a Finnish error and the drink stays as it was

#### Scenario: Spirits in the lanes
- **WHEN** the active player's drink is Gin, Vodka or Viski
- **THEN** the lanes fill with that spirit's colour under a thin surface line instead of a head of foam, and the level stays visible on the dark lanes

#### Scenario: Gin and vodka
- **WHEN** one player drinks Gin and another Vodka
- **THEN** both drinks are equally clear, and Gin shows a lemon wheel at its surface while Vodka does not

### Requirement: Saved profile coaster
Vielä yhdet SHALL apply a signed-in player's preferred built-in portrait or custom art when assigning their initial room coaster. The coaster SHALL use the player's room colour. If the preferred built-in portrait is occupied or the custom art is unavailable, the game SHALL provide a free built-in portrait without changing the saved preference.

#### Scenario: Custom coaster at the table
- **WHEN** a signed-in player who selected their uploaded art takes a seat in a new room
- **THEN** their coaster, seat panel and regular pubs show that art in their room colour

#### Scenario: Occupied portrait
- **WHEN** a seated player already holds a joining player's preferred built-in portrait
- **THEN** the new player receives a free portrait and keeps their profile preference
