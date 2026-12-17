# Proposal

## Why

Takahuone needs a third game, and a push-your-luck race around one shared, shrinking supply suits a video call: everyone's greed is everyone's problem. This change builds a plain but complete version of **Kaamoskuume** so the group can play it and decide whether it deserves full art and rule changes of its own.

## What Changes

- A new game, Kaamoskuume, for 2–6 players. Broke gold prospectors share one cabin and one bundle of torches in the polar night of Lapland. They wade out along a trail of hidden gold pieces, dig some up and try to get back before the torches go out and the wolves come. The most gold after three expeditions wins.
- The rules follow the rulebook the user wrote, with three changes after playing: the first piece of gold costs nothing, later expeditions bring a beanie and snowshoes that add steps, and each player after the second adds gold and torches. It is in the genre of Deep Sea Adventure; that game's name, art and text are not used.
- The value of a gold piece stays hidden from everyone, its carrier included, until the expedition that brought it home has ended.
- Advice on the player's own turn: the steps the load leaves, the spaces the next roll can reach, and a warning when the way home is likely to outlast the torches.
- Short comments from the prospectors. Some of them twist well-known lines from the film *Kummeli Kultakuume*; none repeats a line word for word.
- Humorous achievements in the final standings.
- Short sounds: synthesized at first, then recordings that the group picks.
- Quick rules in the lobby and a tutorial during the match, built in the kit so that other games can use them.
- Computer players, so that one person can try the game and small groups can fill the table.
- A painted look: scenes for the join page, the lobby, the table, the wolves and the winner, and painted gold, torches and dice. The trail is a landscape that the view travels through, and its light fades from day to night as the torches burn. The portraits are the group's existing characters.
- A game can set how quickly its computer players act, because a turn here takes up to two actions.

Out of scope:
- New portraits of the characters in arctic clothes.
- Rule variants and lobby settings for the rules, such as fog over the far end, more or fewer torches, a trail that shifts during an expedition, and turn timers. The numbers are kept in one place so that a variant can change them later.
- Characters, names or likenesses from the Kummeli films. The repository is public and the rights are not ours, so the prospectors are the group's own characters.
- Moving Vielä yhdet's 3D dice and sound engine into the kit. That is worth doing only if this game stays.

## Capabilities

### New Capabilities

- `kaamoskuume/game-rules`: the trail, torches, turns, expeditions, scoring, hidden values, and what happens when a player is skipped or removed.
- `kaamoskuume/player-looks`: each player's colour and character.
- `kaamoskuume/computer-players`: what computer players may know and how they play.
- `kaamoskuume/visual-presentation`: what the table shows, on desktop and phone, with and without motion and sound.

### Modified Capabilities

- `game-hosting`: a game may set the default pace of its computer players.

## Impact

- New `games/kaamoskuume` workspace package with rules, server and web parts, portraits and tests. `package-lock.json` gains the workspace link.
- `apps/server/src/games.ts` and `apps/web/src/games.ts` list the game. The front page and the host's game change then offer it without further work.
- `packages/kit`: one optional field in the server contract for the pace of computer players. `apps/server` and `compose.yaml` pass a pace on only when the deployment sets one.
- `Dockerfile`, `ops/smoke-image.sh` and the README name each hosted game and need the new one.
- No new dependencies, and no change to stored rooms of the other games.
