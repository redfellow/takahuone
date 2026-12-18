## ADDED Requirements

### Requirement: Profile from the lobby
Every lobby's header SHALL link to the profile. A profile opened from a lobby SHALL offer a way back to that table and say that the seat is kept and that the player has to mark themselves ready again. Returning SHALL give back the same seat and host role, and a coaster saved during the visit SHALL be available at the table.

#### Scenario: New coaster during the wait
- **WHEN** a signed-in player opens the profile from a lobby, saves a custom coaster and returns
- **THEN** they have the same seat and can pick the new coaster there

### Requirement: Order of the profile page
A signed-in player's profile SHALL show the name, the character and the own coaster before the game history, and the account's own actions last. Signing out SHALL look less prominent than the actions that save the profile.

#### Scenario: Opening the profile
- **WHEN** a signed-in player opens the profile
- **THEN** the name and the character come first and the history after them
