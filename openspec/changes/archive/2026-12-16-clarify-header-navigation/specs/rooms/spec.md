## MODIFIED Requirements

### Requirement: Return to lobby
The host SHALL be able to return the room to its lobby when a match is displayed. After confirmation, the host MAY end a running match and return everyone to the lobby in one action. Returning SHALL clear the match and require seated humans to ready up again. Seated computers SHALL count as ready.

#### Scenario: Non-host asks for the lobby
- **WHEN** a non-host asks to return to the lobby during or after a match
- **THEN** the request is rejected

#### Scenario: Host ends a match and takes everyone to the lobby
- **WHEN** the host confirms returning to the lobby during a running match
- **THEN** the match ends without a winner and the room returns to its lobby with the same players

## ADDED Requirements

### Requirement: Distinct home and lobby controls
Invite and room headers SHALL show the Takahuone logo before the current game's logo. The Takahuone logo SHALL lead to the home page and SHALL ask before leaving a running match or a room with other connected human players. The game logo SHALL offer the return-to-lobby action to the host when a match is displayed.

#### Scenario: Confirm before leaving a populated room
- **WHEN** a player selects the Takahuone logo in a lobby with another connected human player
- **THEN** the page asks for confirmation before navigating home
- **AND** the other players stay in their room
