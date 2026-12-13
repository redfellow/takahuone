# player-identity Specification

## Purpose

Identifies people in a room without accounts: by name and session token, with easy return after a refresh or a device change, and a distinct colour, painted portrait and drink for each player.

## Requirements

### Requirement: Session token
A successful join SHALL return a session token, which the browser SHALL remember per room together with the name. A later join with that token SHALL resume the same person, seat and host role.

#### Scenario: Refresh keeps identity
- **WHEN** a client rejoins with its token after a page refresh
- **THEN** it controls the same person and seat, and the host role is kept

### Requirement: Name normalization and uniqueness
Names SHALL be compared after trimming, NFKC normalization and Finnish lower-casing, and shown with their original case. A join whose normalized name matches an online member SHALL be rejected.

#### Scenario: Case-only duplicate
- **WHEN** someone joins as "reiska" while "Reiska" is online
- **THEN** the join is rejected

### Requirement: Same-name recovery
A join without a valid token whose normalized name matches an offline member SHALL reclaim that member and their seat without approval, issue a new token, and announce the return. Joining is a friends-only trust model: the invite link is the only protection.

#### Scenario: Recovery from another device
- **WHEN** an offline "Reiska" is reclaimed by " reiska " on a phone
- **THEN** the same seat, coasters and regular pubs belong to the new connection

### Requirement: Single controlling connection
Only the latest connection of a person SHALL control them. On a new join, the previous connection SHALL be told it was replaced, and its later commands SHALL be rejected with "Paikkasi on käytössä toisella laitteella."

#### Scenario: Old device sends after reclaim
- **WHEN** the old connection sends a command
- **THEN** it is rejected and the new connection alone controls the seat

### Requirement: Player colour and gentleman coaster
Each member SHALL get a player colour and one of twenty-one character portraits (Härvääjä, Kiltti, Tilasto, Murre, Lurkki, Viilaaja, Nippeli, Pamppu, Minttu, Buttmuncher, Kisse, Tuhtikki, Sandels, Hattu, Jansu, Pöntti, Zoolie, Matrixx, Karva, Olot, Laura) when they join, kept for the life of the room including rematches. No two seated players SHALL share a colour or a character portrait; a person who sits while theirs is taken SHALL get a free one. Their coasters, regular pubs and seat panel SHALL show both.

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

Every coaster, in the picker and everywhere else, SHALL show the character's painted head framed in the player's colour; the three beer coasters (Karva, Olot and Laura) SHALL show a painted beer emblem instead. The interface SHALL identify portrait choices by number and SHALL NOT show character names to players. Only the beer coasters SHALL carry lettering in their art: one parody wordmark each, with a changed name and a redrawn emblem that SHALL NOT copy a real beer's logo.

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
