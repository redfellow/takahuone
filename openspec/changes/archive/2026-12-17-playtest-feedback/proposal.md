# Proposal

## Why

Playing the three games with friends turned up small things that slow the evening down. In Vielä yhdet every turn starts with a button that has only one thing to do, and the next player's turn seems to start while the previous one is still passing out. Newcomers to Vielä yhdet get no help during the match, unlike in Kaamoskuume. In Örkkipokka everyone has a generated face, although the group has coasters of its own.

## What Changes

- **Vielä yhdet, first roll:** the dice of a turn's first roll are thrown for the player, after a moment to see whose turn it is. The "Tilaa kalja" button is gone.
- **Vielä yhdet, passing out:** the table stays with the player who passes out until the spill and the blackout are over. Only then does it turn to the next player, with the turn sound and the dice.
- **Vielä yhdet, teaching:** the lobby shows the rules in a few lines, and the shared tutorial explains the match to those who have not played before.
- **Örkkipokka, coasters:** players have the group's painted coasters instead of drawn faces, and choose theirs in the lobby. The top hats of Herrasmiespokeri go away with the faces they were drawn on.

## Capabilities

### New Capabilities

- `roachlike/player-looks`: the coaster of each Örkkipokka player and choosing it in the lobby.

### Modified Capabilities

- `viela/game-rules`: the first roll of a turn needs no decision.
- `viela/visual-presentation`: turn controls without the roll button, the first roll, the turn that waits for a pass-out, quick rules and the tutorial.
- `roachlike/visual-presentation`: coasters in place of icons and hats.

## Impact

- **Vielä yhdet:** `Table.tsx`, the new `lessons.ts`, `room.tsx`, texts and styles. The server and the saved matches stay as they are: the player's own browser sends the first roll.
- **Örkkipokka:** a new `set-coaster` lobby choice, the coasters on the server in place of the icons, and the portraits in `public/heads`. Rooms saved with icons get coasters when they are restored.
- **Tests:** browser tests hold the first roll back so that they can force its dice.
