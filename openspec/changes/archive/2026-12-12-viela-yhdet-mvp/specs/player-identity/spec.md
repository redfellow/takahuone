# Spec Delta

## Purpose

Identifies people in a room without accounts: by name and session token, with easy return after a refresh or a device change, and a distinct colour and gentleman coaster for each player.

## ADDED Requirements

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
Each member SHALL get a player colour and one of the eight Herrasmiespokeri gentlemen (Härvääjä, Kiltti, Tilasto, Murre, Lurkki, Viilaaja, Nippeli, Pamppu) when they join, kept for the life of the room including rematches. No two seated players SHALL share a colour or a gentleman; a person who sits while theirs is taken SHALL get a free one. Their coasters, regular pubs and seat panel SHALL show both.

#### Scenario: Six players
- **WHEN** six people are seated
- **THEN** each has a different colour and a different gentleman on their coasters

#### Scenario: Colour survives a rematch
- **WHEN** the host starts a rematch
- **THEN** every player keeps their colour and gentleman
