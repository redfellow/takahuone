# rooms Specification

## Purpose

Lets friends create, find and join game rooms by invite link, gather in a lobby, and start matches and rematches together.

## Requirements

### Requirement: Room creation and codes
The server SHALL create a room on `POST /api/rooms` with a unique three-word Finnish beer-themed code `first-second-third`, drawn from fixed ASCII word lists. A colliding code SHALL be resolved by stepping deterministically to the next unused combination. Several rooms SHALL exist at once. The invite link SHALL be `/r/<code>`.

#### Scenario: Collision resolution
- **WHEN** the random code is already in use
- **THEN** the next unused combination is returned

### Requirement: Open room listing
New rooms SHALL be open. `GET /api/rooms/open` SHALL list open rooms that have members, most recently active first, each with the host name, seated count, spectator count and whether a match is playing. Only the host SHALL change visibility, and only in the lobby. A private room SHALL still be joinable by its link.

#### Scenario: Host makes the lobby private
- **WHEN** the host sets the room private in the lobby
- **THEN** the room disappears from the open list but its link still joins

### Requirement: Joining and seating
A join SHALL need a room code and a name of 1–24 characters after trimming, and SHALL fail for an unknown room. A new person SHALL be seated automatically when no match is running and fewer than 6 are seated; otherwise they SHALL join as a spectator. The first joiner SHALL become host.

#### Scenario: Late arrival during play
- **WHEN** a new person joins while a match is running
- **THEN** they join as an unseated spectator who sees the board

#### Scenario: Seventh person in the lobby
- **WHEN** a person joins a lobby with 6 seated
- **THEN** they join as a spectator

### Requirement: Sitting and standing
In the lobby a spectator SHALL be able to sit when fewer than 6 are seated, and a seated person SHALL be able to stand up to spectate. The match seat order SHALL be the order in which people sat.

#### Scenario: Stand up
- **WHEN** a seated person stands in the lobby
- **THEN** they become a spectator and their readiness is cleared

### Requirement: Ready countdown
Only seated people SHALL ready up. When at least 2 are seated and every seated person is ready and online, a countdown SHALL start (5 s by default). When it expires and the conditions still hold, the match SHALL start. Sitting, standing, unreadying, a seated person disconnecting or a lobby removal SHALL cancel it.

#### Scenario: Spectator disconnect keeps countdown
- **WHEN** a spectator disconnects during the countdown
- **THEN** the countdown continues

#### Scenario: Unready cancels
- **WHEN** a seated person unreadies during the countdown
- **THEN** the countdown is cancelled

### Requirement: Lobby management
In the lobby, a person SHALL be able to leave the room; when the host leaves, the host role SHALL pass to the next remaining member. The host SHALL be able to remove another lobby member, whose connection SHALL be closed. The host SHALL be able to close the lobby when no match is running. Closing, or the last member leaving, SHALL delete the room.

#### Scenario: Last member leaves
- **WHEN** the only member leaves the lobby
- **THEN** the room is deleted

#### Scenario: Host cannot remove themselves
- **WHEN** the host tries to remove their own membership
- **THEN** the command is rejected

### Requirement: Rematch
After a match ends, the host SHALL be able to start a rematch: a new match at once with the people still seated, without a readiness step. A rematch SHALL be rejected with fewer than two seated. People who joined during the match SHALL stay spectators.

#### Scenario: Rematch starts at once
- **WHEN** the host starts a rematch with three people seated
- **THEN** a new match with an empty board starts for those three

### Requirement: Return to lobby
After a match ends, the host SHALL be able to return the room to the lobby instead. This SHALL clear the ended match and require everyone seated to ready up again. Only the host SHALL do this, and only after the match has ended.

#### Scenario: Non-host asks for the lobby
- **WHEN** a non-host asks to return to the lobby after a match
- **THEN** the request is rejected

### Requirement: Spectators cannot play
Spectators SHALL see the same live board as players. Every game command from a spectator SHALL be rejected.

#### Scenario: Spectator rolls
- **WHEN** a spectator sends a roll command
- **THEN** it is rejected and the state is unchanged
