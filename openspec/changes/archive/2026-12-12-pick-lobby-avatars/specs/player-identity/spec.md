## Purpose

Identify players across lobby and matches and let them recognise their own coaster.

## ADDED Requirements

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

Every coaster, in the picker and everywhere else, SHALL show the head from the gentleman's card painting in the player's colour. The interface SHALL NOT show the gentlemen's names to players.

#### Scenario: A player looks through the portraits
- **WHEN** a seated player opens the lobby portrait choices
- **THEN** each choice shows a painted head and no gentleman's name
