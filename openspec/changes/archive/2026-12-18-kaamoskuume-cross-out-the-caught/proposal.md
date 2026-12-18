## Why

When an expedition of Kaamoskuume has ended and everyone stands at the cabin, nothing shows who made it home and whom the wolves caught. The players are always listed in the order of the lobby, and the same player can start every expedition.

## What Changes

- A red X crosses out the caught by the cabin, on the player cards and in the results of the expedition, until their next turn.
- The results and the final standings also tell of those who were caught with empty hands.
- The turn order is drawn anew for each expedition, the starter changes, and the player list follows the order. This replaces the rule that the one farthest from the cabin starts.

## Capabilities

### Modified Capabilities

- `kaamoskuume/game-rules`: who starts an expedition, and in which order the players take turns.
- `kaamoskuume/visual-presentation`: the caught are crossed out.

## Impact

Kaamoskuume's rules and web part, with optional fields in saved matches: older ones keep working. The kit hands its random source also to a game's `skipTurn`.
