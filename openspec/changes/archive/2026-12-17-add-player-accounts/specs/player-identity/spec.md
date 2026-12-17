# Player identity

## MODIFIED Requirements

### Requirement: Session token
A successful join SHALL return a session token, which the browser SHALL remember per room together with the name. For a guest, a later join with that token SHALL resume the same person, seat and host role.

#### Scenario: Refresh keeps identity
- **WHEN** a client rejoins with its token after a page refresh
- **THEN** it controls the same person and seat, and the host role is kept

#### Scenario: An account resumes on a second device
- **WHEN** a signed-in player opens the room on a second device using the account that owns their seat
- **THEN** they resume the same member, seat and host role

### Requirement: Same-name recovery
A join without a valid token whose normalized name matches an offline guest member SHALL reclaim that member and their seat without approval, issue a new token, and announce the return. If that person's seat was removed from the running match, they SHALL return as a spectator. Same-name guest recovery uses the room invite as its trust boundary.

#### Scenario: Recovery from another device
- **WHEN** an offline "Reiska" is reclaimed by " reiska " on a phone
- **THEN** the same seat, coasters and regular pubs belong to the new connection

#### Scenario: Return after a removed seat
- **WHEN** a person whose seat was removed joins by the same name during the same match
- **THEN** they return as a spectator and the removed seat stays removed

#### Scenario: Someone uses a signed-in player's name
- **WHEN** a guest or another account joins using the name of an offline account-linked member
- **THEN** the join does not reclaim the member, seat or host role, even if the request supplies the room token
