# Spec Delta

## ADDED Requirements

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
