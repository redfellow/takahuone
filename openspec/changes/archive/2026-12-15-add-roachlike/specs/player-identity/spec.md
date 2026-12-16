# Spec Delta

## MODIFIED Requirements

### Requirement: Same-name recovery
A join without a valid token whose normalized name matches an offline member SHALL reclaim that member and their seat without approval, issue a new token, and announce the return. If that person's seat was removed from the running match, they SHALL return as a spectator. Joining is a friends-only trust model: the invite link is the only protection.

#### Scenario: Recovery from another device
- **WHEN** an offline "Reiska" is reclaimed by " reiska " on a phone
- **THEN** the same seat, coasters and regular pubs belong to the new connection

#### Scenario: Return after a removed seat
- **WHEN** a person whose seat was removed joins by the same name during the same match
- **THEN** they return as a spectator and the removed seat stays removed

## ADDED Requirements

### Requirement: Disconnection retains membership
A disconnect SHALL mark the person offline and clear their readiness. It SHALL NOT remove their match seat, change the match state or transfer the host role by itself.

#### Scenario: Seated player disconnects mid-match
- **WHEN** a seated person disconnects while a match is running
- **THEN** their seat and its state stay unchanged
