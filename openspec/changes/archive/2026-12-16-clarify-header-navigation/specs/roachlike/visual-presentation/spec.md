## MODIFIED Requirements

### Requirement: Shared lobby and match controls
The Roachlike lobby SHALL use the shared sit, stand and ready controls and countdown. After a match the table SHALL offer the host a rematch and a return to the lobby. The host MAY confirm ending an ongoing match using the shared header and take everyone back to the lobby.

#### Scenario: Rematch starts the next match at once
- **WHEN** the host starts a rematch with two or more people seated
- **THEN** a new match is dealt to the same seated people without a lobby or readiness step

#### Scenario: Group changes in the returned lobby
- **WHEN** the room has returned to a lobby after a match
- **THEN** a newcomer can sit and the host can remove a seated person before the next match

#### Scenario: Only the host returns to a lobby after the end
- **WHEN** a non-host asks to return the group to the lobby during or after a match
- **THEN** the request is rejected

#### Scenario: Host must confirm an early end
- **WHEN** the host requests a return to the lobby during play without confirming the early end
- **THEN** the request is rejected
