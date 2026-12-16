# Polish the Takahuone release controls

## Why

The 1.0.0 release needs a repository link and consistent room controls. The games already share a room shell but still present invitations, audio and headers differently.

## What Changes

- Link to Takahuone on GitHub from the front-page header and set the release version to 1.0.0.
- Use common themed invite controls; highlight the control that just copied successfully.
- Match game header geometry to Vielä yhdet and use the same accessible volume slider in both games.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-picker`: Repository link in the landing header.
- `rooms`: Shared invite feedback and aligned game headers.
- `viela/game-audio`: Add a volume slider to the game header.

## Impact

Takahuone's front page and version metadata, the shared room kit, and both games' web UI. Audio preference keys and room URLs stay compatible.
