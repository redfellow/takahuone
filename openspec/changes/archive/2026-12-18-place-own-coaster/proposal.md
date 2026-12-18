## Why

A player who uploaded their own coaster could not choose which part of the picture shows in the round coaster: the server cut the middle square. The coaster also did not show up at the table, because it was used only when chosen as the default look, and the lobby's character picker offered no way to pick it.

## What Changes

- After choosing a picture, the player moves and zooms it inside a round coaster: by dragging, pinching, scrolling, the zoom slider or the keyboard. The browser uploads the square that the coaster shows. The chosen file may be larger than an upload, since the browser makes the square.
- Saving a coaster makes it the default look. Removing it while it is the default leaves the look to the table.
- Each game's character picker offers the player's own coaster first, when they have one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-accounts`: the custom coaster can be placed in its circle, becomes the default look, and can be chosen at the table.

## Impact

The profile page gets `CoasterCrop`. The kit passes a signed-in person's coaster to games in `ChoiceContext`, and offers `ownCoasterChoice` for their pickers. Vielä yhdet, Örkkipokka and Kaamoskuume get a `use-coaster` lobby choice and an `ownCoaster` field in their lobby views. The account store sets the default look when a coaster is saved or removed.
