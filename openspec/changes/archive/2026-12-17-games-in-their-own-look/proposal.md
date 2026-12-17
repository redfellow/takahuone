## Why

On the front page every game is listed in the same font and colours, so finding the right one takes reading. Kaamoskuume's picture there was also not the one in its own header.

## What Changes

- Each game is shown with its own icon, font and colours in the game picker, in the list of open rooms and in the dialog that changes the game.
- Kaamoskuume's icon is the torch of its header.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-picker`: games and open rooms are listed in the games' own looks.
- `game-switching`: so are the games to change to.

## Impact

The kit's `GameWeb` contract gets the name's two parts and the game's look. Each game fills them in. The front page and the kit's `GameSwitch` use them.
