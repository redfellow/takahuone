## Why

A saved coaster could not be adjusted: only the finished 256-pixel picture was kept, so moving the crop meant finding and choosing the file again. Saving the profile's defaults gave no visible sign either, because the confirmation was at the bottom of a long page, and the save button looked the same whether or not there was anything to save.

## What Changes

- The whole picture, scaled down, and its placement are kept with a coaster. "Muokkaa rajausta" reopens it where it was left. Only its owner can fetch it.
- The profile's confirmations and errors appear as short messages over the lower edge of the window.
- The save buttons are muted and cannot be pressed while there is nothing to save.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `player-accounts`: a saved coaster can be placed again, saving is confirmed visibly, and saving is offered only when something changed.

## Impact

The `accounts` table gets the nullable columns `coaster_original` and `coaster_crop`, added to existing databases at start. `PUT /api/account/coaster` accepts an optional `original`, and `GET /api/account/coaster` returns it to its owner. Coasters saved earlier have no whole picture, so they need to be chosen once more before they can be adjusted.
