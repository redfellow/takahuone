## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Lobby on big screens
On big screens the invite page, the room header and the lobby SHALL grow by the same factor as the game's table, up to 1.4 times, without horizontal scrolling.

#### Scenario: Lobby on a big monitor
- **WHEN** a lobby is open in a window of 2800 × 1500 pixels
- **THEN** its texts and controls are 1.4 times as large, and the ready button is in sight
