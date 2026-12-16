# Design

## Context

See proposal.md for motivation and the specs for behaviour. The earlier changes prepared this one: a room stores `lobbies` per game, a ready mark carries a key, a game's code loads separately, and history is part of the game's lobby state.

## Goals / Non-Goals

**Goals:**
- One command in the kit. No game knows that games can be changed.
- A member's connection and identity are untouched by the change.

**Non-Goals:**
- Carrying anything from one game into another, such as turning a portrait into an icon.

## Decisions

### One host command, only without a match

`set-game` names the new game. It requires a lobby without a match, like Vielä yhdet's `set-mode`, and keeps the revision check. After a match the host first returns to the lobby, which already exists and tells everyone that the night is moving on.

*Alternative:* allow it straight from the recap. Rejected for now because the recap would vanish for people still reading it.

### Lobby state is created when first needed

Changing the game picks `lobbies[newGame]`, or asks the game for a fresh one. The game then gives a look to each member who lacks one and settles clashes between seated players, using the same steps as when a person joins or sits. Looks of people who have left are dropped when that happens.

### The ready key includes the game

The kit puts the game identifier in front of the key the game provides, so a ready tap made for another game never matches. Choices that skip the revision check, such as a drink, also name their game and are refused if it has changed.

### The client changes games without reconnecting

The room session sits above the game in the component tree. When `gameId` changes, the page keeps showing the old lobby, without controls, until the new game's code and styles have loaded, and then swaps. If loading fails, it shows a Finnish error with a button to try again. The old game's sounds stop at the swap.

## Risks / Trade-offs

- [Styles of both games are loaded at once after a change] → Each is nested under its own class. A browser test goes there and back and compares the first lobby with the last.
- [A slow phone is still loading when others ready up] → The countdown needs everyone seated to be ready, and the ready button appears only after loading.
- [The host removes computer players by accident] → The change asks first when it would remove anyone.
