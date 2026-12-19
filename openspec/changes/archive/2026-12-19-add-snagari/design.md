# Design

## Context

See proposal.md for motivation and the specs for the rules. The game plugs into the kit's contracts like the others. `computers.action` receives the whole match, so fairness is the game's job, and a room's spectators may include a player's second window.

## Decisions

### Each food is counted on its own

The published descriptions of the game that inspired this one are vague on whether the bell compares grand totals or each kind. Counting each food on its own makes the choice between a card's two halves matter, so that is the rule here.

### The card mix was simulated

There are 28 food cards. Each has one portion of one food and two or three of another. All portions together are 33, 24, 24 and 14 from the most common food to the rarest. Computer players played 120 matches at each size:

| Players | Rounds | Cards drawn per round | Bells that were right | Turns per match |
| --- | --- | --- | --- | --- |
| 2 | 4.3 | 4.5 | 64 % | 24 |
| 3 | 4.8 | 4.2 | 62 % | 25 |
| 4 | 4.9 | 5.8 | 51 % | 33 |
| 5 | 5.2 | 7.3 | 47 % | 43 |
| 6 | 5.4 | 8.8 | 38 % | 53 |

Each of the four foods ran out in 14–36 % of the bells that were right, and the deck never ran out. Change the mix only with a new simulation.

### Foods change, places on the menu do not

Cards refer to a dish, a number from 0 to 3, and the match holds the menu that names each dish. A dish has the same colour whatever is served, so the board reads the same every night. Adding a food means adding it to a group, a picture and a name.

### The view is built for one person

`viewFor` takes the match and a person. It leaves out the viewer's own card, every held card for spectators, the deck's order, and others' guesses. Computer players and the browser use the same view and the same `tally`, so the board's numbers and the server's verdict cannot disagree.

### Computers reason from what others dared

A computer weighs every card it has not seen as its possible own. Counting them as equally likely made it ring far too early: with six players only 15 % of the bells were right. The seller saw the computer's card and still sold, so cards under which the seller had a better choice now count for a fifth.

### Easy computers err like people

The first play test felt like cheating: simulated people who ring at one, two or three portions over what they see won only 32, 37 and 18 % of matches of two against that computer. It is now the hard level. The easy one, which is the default, ignores what the last seller's choice tells, and its idea of each risk is off by up to 0.6 either way unless the matter is certain. The same people win 47, 51 and 38 % against it (400 matches each), and 11, 32 and 36 % at a table of four (200 matches each), where an even share is 25 %. The error is a hash of the situation, so a computer's choice still depends only on its view.

The table above was made with hard computers.

### One over is yellow, two over is red

Ringing at one portion over is right only about 40 % of the time, so red there would be bad advice.

### The last one to take a card answers

`sellerId` is kept apart from the turn, so skipping an idle player does not move the blame. After a skip the turn can come back to the seller, who then cannot ring on themselves. If the deck is empty at a skip, the round is dealt again without a scolding.

### A leaving player ends the round

Their card is part of the stock that others have reasoned about. Keeping it would leave a card without a holder, and removing it would change the sums, so the round is dealt again and the next scolding keeps its value.

### Guesses name what they are about

A guess carries the moment it was made for, and it is refused if the orders have changed since. Like any command a guess raises the room's revision, so an action sent at the same instant can be refused once. Örkkipokka's predictions work the same way.

### Pictures are listed in one place

`ART` in `src/web/assets.ts` names every picture except the scene, which the stylesheet uses. Better art replaces files without touching components.

## Risks

- Computers play on while someone reads a round's result. The result shows everything needed, and the board is complete when it is closed.
- Six players get few turns each in a round. Guessing gives them something to do.
