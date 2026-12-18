## Why

The profile could only be reached from the front page, so a player waiting in a lobby had to leave the table to change their coaster. If they were alone there, leaving or even reloading the page deleted the table. The lobbies also showed the sound settings and the invite link twice, the short rules pushed the players out of sight, and only the tables grew on big screens.

## What Changes

- Every lobby links to the profile, and the profile leads back to the same seat.
- An empty lobby is kept for 30 minutes, like a room with a match, instead of being deleted at once.
- The short rules are open on the first visit to a game's lobby only.
- The lobby shows the invite link and the sound settings once. On a phone the link is above the players.
- The front page, the invite pages, the lobbies and the profile grow on big screens like the tables.
- The front page shows the games in one row, its form fits a laptop's window, and a signed-in player sees their own name and character.
- The profile shows the name, character and coaster before the history.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `persistence`: how long an empty lobby is kept.
- `rooms`: where the invite link is, and the lobby on big screens.
- `game-hosting`: when the short rules are open.
- `viela/game-audio`: where the volume slider is.
- `game-picker`: the front page's layout and the signed-in player.
- `player-accounts`: the profile from the lobby and its order.

## Impact

`packages/kit` (rooms, lobby, top bar), `apps/web` (front page, profile) and the games' texts about accounts.
