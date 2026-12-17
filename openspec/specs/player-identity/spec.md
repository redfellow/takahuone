# player-identity Specification

## Purpose

Identifies people in a room through a guest room token or a Takahuone account, so players can refresh or change devices and recover their seat.

## Requirements

### Requirement: Session token
A successful join SHALL return a session token, which the browser SHALL remember per room together with the name. For a guest, a later join with that token SHALL resume the same person, seat and host role.

#### Scenario: Refresh keeps identity
- **WHEN** a client rejoins with its token after a page refresh
- **THEN** it controls the same person and seat, and the host role is kept

#### Scenario: An account resumes on a second device
- **WHEN** a signed-in player opens the room on a second device using the account that owns their seat
- **THEN** they resume the same member, seat and host role

### Requirement: Name normalization and uniqueness
Names SHALL be compared after trimming, NFKC normalization and Finnish lower-casing, and shown with their original case. A join whose normalized name matches an online member SHALL be rejected.

#### Scenario: Case-only duplicate
- **WHEN** someone joins as "reiska" while "Reiska" is online
- **THEN** the join is rejected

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

### Requirement: Single controlling connection
Only the latest connection of a person SHALL control them. On a new join, the previous connection SHALL be told it was replaced, and its later commands SHALL be rejected with "Paikkasi on käytössä toisella laitteella."

#### Scenario: Old device sends after reclaim
- **WHEN** the old connection sends a command
- **THEN** it is rejected and the new connection alone controls the seat

### Requirement: Disconnection retains membership
A disconnect SHALL mark the person offline and clear their readiness. It SHALL NOT remove their match seat, change the match state or transfer the host role by itself.

#### Scenario: Seated player disconnects mid-match
- **WHEN** a seated person disconnects while a match is running
- **THEN** their seat and its state stay unchanged
