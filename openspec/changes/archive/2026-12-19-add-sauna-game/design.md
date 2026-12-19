# Design

## Context

See proposal.md for motivation and the specs for the rules. The game plugs into `GameServer`, `GameWeb` and `GameRoom` like the others. Four facts about the kit shape the design:

- A command made from an old revision is refused. If the next player acts at once, a challenge that is on its way is lost.
- `computers.action` receives the whole match, hidden cards included. Fairness is the game's job.
- When a computer's action throws, the kit logs it and does not try again until something else happens in the room.
- `computers.prediction` is asked of every computer, also out of turn. It suits challenges and answers.

## Goals / Non-Goals

**Goals:**
- Pure rules that are tested and easy to vary.
- Hidden cards that cannot leak, because the view is built from nothing rather than copied and trimmed.
- A look that is plain but good enough to judge whether the game is fun.

**Non-Goals:**
- Guaranteeing a challenge against every delay. The pause makes a lost one rare, not impossible.

## Decisions

### The pause is a moment in the match

A played card sets `turn.openAt` to three seconds later. `apply` gets the server's `now` and refuses a card or a pass before that, while a challenge is always welcome. The browser shows the time left and enables the buttons when it is over. There is no pause after a pass or a challenge, after a last card, which waits for answers anyway, or with two players, where nobody but the next player could challenge.

*Alternative:* accept challenges from a stale revision. That would need an exception in the kit's handling of commands, and a challenge could hit another card than the one its maker saw.

### Computers wait through a small hook in the kit

`computers.notBefore(match)` gives the earliest moment of a computer's turn. The kit waits for the longer of that and the usual pace, and checks it again when the timer fires. Predictions do not wait, so a computer can challenge during the pause. The game uses the same hook to leave a challenged card in sight for a moment.

*Alternative:* have the computer send an empty action until the pause is over. Each one would raise the room's revision and so refuse the very challenges the pause is for.

### Everybody answers a last card at the same time

The match keeps a list of those who have yet to answer, and `activeSeat` is the first of them, so skipping and the idle clock work as usual. Answers are accepted in any order. Two answers sent at once clash on the revision; the browser sends the second one again by itself, because letting a card be means the same whatever else has happened to it. A challenge is never sent again by itself.

### A view for each person

`viewFor(match, personId)` builds a new object with claims and counts, and the hand of that person only. Cards get their ids after shuffling. The log holds a real card only in a challenge, which turns it face up. Computer players get the same view as a person in their seat, so the deck, the pile and other hands are out of their reach by type.

### Where the stove goes out

The end card is never drawn, so the match keeps only the cards above it: the match is over when that list is empty. The cards below stay out of the match and are not even stored. The depth was chosen by simulating 400 matches of computer players for each mode and group. A turn is a card, a pass or a challenge.

| Players | Full: cards to draw | Turns, mean (10–90 %) | Short: cards to draw | Turns, mean (10–90 %) |
| --- | --- | --- | --- | --- |
| 2 | 44 | 63 (47–72) | 20 | 32 (27–38) |
| 3 | 46 | 70 (63–77) | 22 | 37 (31–44) |
| 4 | 48 | 75 (67–83) | 24 | 42 (36–48) |
| 5 | 50 | 80 (72–89) | 26 | 49 (42–55) |
| 6 | 52 | 87 (78–96) | 28 | 55 (47–62) |

At 10–15 seconds a turn this is roughly a quarter of an hour for a full match and up to ten minutes for a short one. The pace is an estimate until people have played. Full matches handed out 1.7–2.0 trophies on average, and short ones 0.6–0.8.

### Order within one action

A trophy that ends the match ends it before anyone draws. Otherwise the loser of the challenge draws first and the trophy's taker after that, and both get only what is left. When the last card to draw is taken, the action is finished and the points are counted.

### Departures

A player who leaves takes their cards, points and trophies along. Their card on top of the pile stays, but there is nobody to lose a challenge on it, so it can no longer be challenged.

### The name is in one place

The title comes from one constant in `strings.fi.ts`. The id `sauna` names the folder, the package and the root class, and need not change with the title.

## Risks / Trade-offs

- Three seconds may feel slow in a quick group or short on a bad connection → the length is one number in the rules that the match carries.
- Computer players lose most of their challenges, about six in ten → they are opponents for trying the game, and their limits are constants in one file.
