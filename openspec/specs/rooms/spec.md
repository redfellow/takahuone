# rooms Specification

## Purpose

Lets friends create, find and join game rooms by invite link, gather in a lobby, and start matches and rematches together.

## Requirements

### Requirement: Room creation and codes
The server SHALL create a room on `POST /api/rooms` with a unique three-word Finnish beer-themed code `first-second-third`, drawn from fixed ASCII word lists. A colliding code SHALL be resolved by stepping deterministically to the next unused combination. Several rooms SHALL exist at once. The invite link SHALL be `/r/<code>`. Joining SHALL treat a room ID as opaque so a stored room remains joinable even if its ID does not match the current code format.

#### Scenario: Collision resolution
- **WHEN** the random code is already in use
- **THEN** the next unused combination is returned

### Requirement: Open room listing
New rooms SHALL be open. `GET /api/rooms/open` SHALL list open rooms where at least one person is online, most recently active first, each with its game, the host name, seated count, spectator count and whether a match is playing. Only the host SHALL change visibility, and only in the lobby. A room that is private, or that everyone has left without closing, SHALL still be joinable by its link.

#### Scenario: Host makes the lobby private
- **WHEN** the host sets the room private in the lobby
- **THEN** the room disappears from the open list but its link still joins

#### Scenario: The list names the game
- **WHEN** a client asks for the open rooms while a roachlike room is open
- **THEN** that room's entry names roachlike as its game

#### Scenario: Everyone has gone
- **WHEN** the last person online at an open table closes the browser, and only computer players or offline members remain
- **THEN** the room is not listed until a person is online there again

### Requirement: Joining and seating
A join SHALL need a room ID and a name of 1–24 Unicode code points after trimming and NFC normalization, and SHALL fail for an unknown room. A new person SHALL be seated automatically when no match is running and fewer than the game's maximum are seated; otherwise they SHALL join as a spectator. The first human joiner SHALL become host.

#### Scenario: Late arrival during play
- **WHEN** a new person joins while a match is running
- **THEN** they join as an unseated spectator who sees the public view

#### Scenario: Seventh person in the lobby
- **WHEN** a person joins a lobby with 6 seated
- **THEN** they join as a spectator

#### Scenario: Name containing emoji
- **WHEN** a person's trimmed name consists of 24 single-code-point emoji
- **THEN** the name is accepted, but adding a 25th code point makes the name too long

### Requirement: Sitting and standing
In the lobby a spectator SHALL be able to sit when fewer than the game's maximum are seated, and a seated person SHALL be able to stand up to spectate. The match seat order SHALL be the order in which people sat.

#### Scenario: Stand up
- **WHEN** a seated person stands in the lobby
- **THEN** they become a spectator and their readiness is cleared

### Requirement: Ready countdown
Only seated people SHALL ready up. When the game's minimum is met and every seated person is ready and online, a countdown SHALL start (5 s by default). Computer seats count as ready and online. When it expires and the conditions still hold, the match SHALL start. Sitting, standing, unreadying, a seated person disconnecting, a new seated joiner or a lobby removal SHALL cancel it.

#### Scenario: Spectator disconnect keeps countdown
- **WHEN** a spectator disconnects during the countdown
- **THEN** the countdown continues

#### Scenario: Unready cancels
- **WHEN** a seated person unreadies during the countdown
- **THEN** the countdown is cancelled

### Requirement: Ready button in sight
In the lobby of every game, the button for readying up and the countdown to the start SHALL stay on screen while the player scrolls the players, characters and other choices, on desktop and on phones.

#### Scenario: Long lobby on a laptop
- **WHEN** a seated player opens a lobby that is taller than a 1280×720 window
- **THEN** "Olen valmis" is visible without scrolling

#### Scenario: Countdown at the top of the page
- **WHEN** the countdown starts while a phone player is at the top of the lobby
- **THEN** the countdown is visible without scrolling

### Requirement: Lobby management
A member SHALL be able to leave in a lobby or after a match ends. During a running match only spectators SHALL be able to leave. When the host leaves, the host role SHALL pass to the next remaining human, or to the next human to join if none remain. Disconnecting alone SHALL NOT transfer the host role. The host SHALL be able to remove another lobby member, whose connection SHALL be closed. The host SHALL be able to close the lobby when no match is running. Closing, or the last member leaving, SHALL delete the room and close affected connections.

#### Scenario: Last member leaves
- **WHEN** the only member leaves the lobby
- **THEN** the room is deleted

#### Scenario: Host cannot remove themselves
- **WHEN** the host tries to remove their own membership
- **THEN** the command is rejected

#### Scenario: Member leaves after a match
- **WHEN** a seated person leaves the room after the match ends
- **THEN** they are no longer seated for a rematch

### Requirement: Rematch
After a match ends, the host SHALL be able to start a rematch: a new match at once with the people still seated, without a readiness step. A rematch SHALL be rejected when the number seated is below the game's minimum. People who joined during the match SHALL stay spectators.

#### Scenario: Rematch starts at once
- **WHEN** the host of a Vielä yhdet room starts a rematch with three people seated
- **THEN** a new match with an empty board starts for those three

### Requirement: Return to lobby
The host SHALL be able to return the room to its lobby when a match is displayed. After confirmation, the host MAY end a running match and return everyone to the lobby in one action. Returning SHALL clear the match and require seated humans to ready up again. Seated computers SHALL count as ready.

#### Scenario: Non-host asks for the lobby
- **WHEN** a non-host asks to return to the lobby during or after a match
- **THEN** the request is rejected

#### Scenario: Host ends a match and takes everyone to the lobby
- **WHEN** the host confirms returning to the lobby during a running match
- **THEN** the match ends without a winner and the room returns to its lobby with the same players

### Requirement: Spectators cannot play
Spectators SHALL see the game's public live match view. Every game command from a spectator SHALL be rejected.

#### Scenario: Spectator rolls
- **WHEN** a spectator sends a roll command
- **THEN** it is rejected and the state is unchanged

### Requirement: Consistent invite controls
All games SHALL use the same invite copy behavior, with styling from the active game theme. The lobby SHALL show the invite link once: beside the players, or above them in a narrow window. While a match is displayed, the room header SHALL have the copy control. Successful copying SHALL temporarily highlight the control that copied the link and give textual confirmation. When clipboard access fails, the player SHALL receive the invite URL for manual copying.

#### Scenario: Copy an invite
- **WHEN** a player activates a copy control and clipboard writing succeeds
- **THEN** the current absolute room URL is copied and the activated control shows the theme's active styling until feedback expires

#### Scenario: Inviting on a phone
- **WHEN** a person opens a lobby on a phone
- **THEN** the invite link is above the players, and the header has no second copy control

#### Scenario: Clipboard is unavailable
- **WHEN** writing the invite URL to the clipboard fails
- **THEN** the URL is provided for manual copying and the control shows no success state

### Requirement: Spectators in sight
During a match in any game and on its final board, everyone SHALL see who is watching: "Katsomossa" with the number of connected people without a seat in the match, and each one's picture and name near the players. A spectator SHALL see themself marked "(sinä)". With nobody watching, nothing SHALL be shown.

#### Scenario: A spectator arrives
- **WHEN** Anneli opens the link of a running match
- **THEN** everyone sees "Katsomossa 1" with Anneli's picture and name

### Requirement: Consistent game header geometry
Both games SHALL use the Vielä yhdet header height for equivalent views when the controls fit in one row. On narrow screens the controls SHALL wrap and remain usable.

#### Scenario: Compare room headers
- **WHEN** both games are open at a viewport where their room header controls fit on one row
- **THEN** their headers have the same height

### Requirement: Short top bar on phones
On a phone, upright or sideways, the top bar of every lobby and match SHALL leave out the volume slider when the game also has a button for its sounds, and the note on whether the table is open. The volume SHALL then be in the rules dialog. A lost connection SHALL still be shown. On a screen 390 px wide the bar SHALL have at most two rows under the logos, also for the host of a running match.

#### Scenario: The host's bar during a match
- **WHEN** the host of a running match looks at the top bar on a phone 390 px wide
- **THEN** inviting, the rules and ending the match are in one row

### Requirement: Distinct home and lobby controls
Invite and room headers SHALL show the Takahuone logo before the current game's logo. The Takahuone logo SHALL lead to the home page and SHALL ask before leaving a running match or a room with other connected human players. The game logo SHALL offer the return-to-lobby action to the host when a match is displayed.

#### Scenario: Confirm before leaving a populated room
- **WHEN** a player selects the Takahuone logo in a lobby with another connected human player
- **THEN** the page asks for confirmation before navigating home
- **AND** the other players stay in their room

### Requirement: Lobby on big screens
On big screens the invite page, the room header and the lobby SHALL grow by the same factor as the game's table, up to 1.4 times, without horizontal scrolling.

#### Scenario: Lobby on a big monitor
- **WHEN** a lobby is open in a window of 2800 × 1500 pixels
- **THEN** its texts and controls are 1.4 times as large, and the ready button is in sight
