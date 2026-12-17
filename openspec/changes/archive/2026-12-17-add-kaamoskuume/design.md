# Design

## Context

See proposal.md for motivation and the specs for the rules. The kit already carries rooms, identity, reconnects, spectators, rematches, host skipping, hidden views and computer players. The game plugs into `GameServer`, `GameWeb` and `GameRoom` like the other two.

Three facts about the kit shape the design:
- `computers.action` receives the whole match, hidden values included. Fairness is the game's job.
- The browser gets only the latest view, never a list of events, and one action can finish a turn, an expedition and start the next.
- `POST /api/test/<name>` is registered once per test hook name, and Vielä yhdet already uses `dice`. A second hook with that name stops the test server from starting.

## Goals / Non-Goals

**Goals:**
- A rules engine that is pure, tested and easy to vary.
- Hidden values that cannot leak, because the view is built from nothing rather than copied and trimmed.
- A look that is plain but good enough to judge whether the game is fun.

**Non-Goals:**
- Sharing dice, sound or portraits through the kit in this change.
- A general rule-variant system. Only numbers are configurable, and only in code.

## Decisions

### The numbers live in one object that the match carries

`RULES` holds the torches, expeditions, dice faces, levels, values, stash size, pocket and gear for two players, and `rulesFor` adds what a bigger group brings. A match stores the object it started with, and the engine reads only that copy. A later variant then changes numbers without touching the engine, and a match saved before the change still finishes under its own rules.

*Alternative:* module constants. Rejected because the user already plans rule changes.

### A turn is one or two actions

Actions are `roll` with `turnBack`, then `take`, `drop` with the index of a carried piece, or `leave`. `bury` with an order of indices is used only after an expedition. The turn's phase is `roll`, `dig` or `bury`.

Torches burn in the transition to a player's turn, not in the roll, so the player sees the real supply before choosing. The dig phase is skipped when there is nothing to take or drop.

### Burial runs as turns

When an expedition ends, the engine queues the players who were caught, nearest first. It lays their gold itself while the order makes no visible difference, and otherwise gives that player a `bury` turn. `activeSeat` then points at them, so the kit's skip, idle clock and computer timer work without a special case. After the last expedition nothing is buried, because no one would walk the trail again.

Stashes are filled piece by piece: a piece goes on the current stash if the total stays within three, and otherwise starts a new one. This keeps both rulebook sentences true, "at most three" and "a stash stays together".

*Alternative:* always lay gold in carrying order. Simpler, but the rulebook gives the player the choice, and it decides what the next expedition finds at the far end.

### The view is built from public facts only

`viewMatch` builds a new object with levels and counts. Values appear only in the results of ended expeditions. Gold pieces get no identifiers in the view; a carried piece is named by its place in the load. The log holds levels, never values. All viewers get the same view, so no person is a special case. A test plays whole matches and searches every view for values of gold that has not been revealed.

### The log drives the animations

Each action appends public events to the match log, such as `turn` with the torches it burnt, `roll` with its path, `take`, `home`, `wolves` and `results`. Every event has a running number. The browser plays the events newer than the last one it has seen, in order, and then shows the latest view. A viewer who joins or reconnects starts from the latest number and sees no replay. The log keeps the latest 200 events.

*Alternative:* derive events by comparing two views, as Vielä yhdet does. One action here can burn torches, roll, end the expedition and start the next one, which a comparison cannot put back in order.

### Computer players decide from the view

The computer's action is chosen by a function that takes the public view and the seat, not the match, so hidden values are out of reach by type. It compares the expected turns home with the turns the torches will last at the current burn. Daring differs by seat through a hash of the match and seat, which keeps decisions repeatable in tests.

### Advice uses the same estimates as the computers

`rules/forecast.ts` works out the range of steps, the spaces the next roll can end on, the expected turns home and the rounds the torches will last. It reads only the public view. The computer players and the turn panel share it, so the advice and the computers cannot disagree. The warning is an estimate and is worded as one: the burn changes with everyone's choices.

*Alternative:* an exact chance of getting home. Rejected because it depends on what the others pick up, so an exact number would promise too much.

### Kinder than the rulebook, on purpose

Playing showed that three pieces of gold almost never came home. A simulation of a player who turns back with the third piece, dug up from space 5 on, gave 3–7% with one computer opponent, because the load slows the walk and burns the light at once. Four or more pieces never came home. Three changes fix it together:

- **The first piece fits in the pocket** and costs nothing. This moves the cliff by one piece.
- **Gear** adds a step to each roll on the second expedition and two on the third, so daring grows during a match.
- **Each player after the second** adds eight pieces of gold and five torches. Everyone burns the same torches, so a longer trail alone did not help six players, and 32 pieces ran out before their last expedition.

The same player then brings three pieces home 71%, 95% and 98% of the time with two at the table, and 28%, 68% and 73% with six. A fourth piece is the new gamble: 1%, 3% and 15%.

*Alternatives:* more torches or gear alone. 35 torches left a deep trip with three pieces near 0%, and gear alone did nothing for the first expedition. A trail in two directions was put off, because the camera, the overview and the burial all assume one line.

### Pace of computer players

`computers.delayMs` is optional in the contract. The order is: deployment setting, the game's own pace, 4300 ms. `apps/server` and `compose.yaml` currently always set 4300, which would override every game. Both must leave it unset by default, and the server must read an empty value as unset, because Compose passes one. This game uses 2200 ms, because a turn takes up to two actions and the roll is animated.

### The trail is a winding grid

The trail is a CSS grid whose rows run in alternating directions from the cabin, with as many columns as the width allows: about six on a phone and eleven on a desktop. Prospectors are drawn on top of the grid and moved from space to space with the Web Animations API. The order in the document is the walking order, so screen readers follow the trail too.

### Looks, portraits and sounds are copied, not shared

The head pictures used by Vielä yhdet are copied to the game's `public/heads` (about 0.7 MB) because games may not depend on each other. Dice are drawn in CSS, and the steps, the turn bell and the countdown are synthesized. The other sounds are recordings that the user picked, evened by perceived loudness rather than by peak, because equal peaks left them up to 25 dB apart. If the game stays, a later change can move the portraits, the 3D dice and the sound engine into the kit and delete the copies.

### Teaching is shared, lessons are the game's

The kit keeps the two preferences (`<id>:played`, `<id>:tutorial`), draws the quick rules and shows one lesson at a time. A game supplies `quickRules`, `tutorial: true` and a list of lessons, each with a condition on its own view, and puts `Tutorial` where its table has room. Lessons do not block the table, because a dialog would hide the thing it explains and hold up a call. The lessons seen are kept per match in the session storage, so a reload does not start over and a rematch can teach again. Örkkipokka keeps its own older hints for now; its lobby shows no quick rules.

### Name and identifier

The name is Kaamoskuume. The user's rulebook and the first builds called the game Kaamoskultakuume, which was a mouthful. The identifier is `kaamoskuume` for the folder, the package, the root class, the stored rooms and the URLs. The test hook is `kaamos-dice`.

## Risks / Trade-offs

- [Hidden values leak through a new field] → The view is built from public facts, and a test searches every view in full matches.
- [Waiting on a call with six players: a rough simulation gave about 90 turns per match] → A turn needs at most two taps, computer players act quickly, and animations stay under about two seconds.
- [The kinder rules may be too kind to big groups: computer players in a match of six are caught on 3% of their expeditions, and 13–18% in a match of two] → People take more risks than the computers. The numbers are in `RULES` and `rulesFor`, and playtests decide.
- [An absent player can hold up the burial] → The host can skip it after the shared idle time.
- [A match could last forever if nobody carries anything and nobody turns back] → Accepted: it needs every human to choose it, and the host can end the match. Computer players always turn back.
- [The copied portraits add 0.7 MB] → Accepted for the trial, and removable when they move to the kit.
- [The host's game change is still in an open pull request] → This change does not depend on it. Its picker needs only the game's card and styles.

## Migration Plan

The game is new and changes no stored data. To roll back, take it out of both game lists. The server then discards its rooms at the next start, as it does for any missing game.
