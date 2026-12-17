# game-rules Specification

## Purpose

Defines the authoritative rules of Vielä yhdet: a push-your-luck pub-crawl dice race where players roll four dice, drink their way up pubs with pints in hand, and bank progress as beer coasters until someone wins three regular pubs.

## Requirements

### Requirement: Match setup
A match SHALL have 2–6 seats, one per distinct person, in the room's seating order. The starting seat SHALL be chosen at random. The board SHALL have eleven pubs numbered 2–12 with 3, 5, 7, 9, 11, 13, 11, 9, 7, 5 and 3 rounds respectively. No pub is claimed and no coasters are placed at the start.

#### Scenario: Board heights
- **WHEN** a match starts
- **THEN** pubs 2 and 12 have 3 rounds, pub 7 has 13 rounds, and every pub is unclaimed and empty

#### Scenario: Too few players
- **WHEN** a match is started with one seat
- **THEN** it is rejected

### Requirement: Turn structure
On their turn the active seat SHALL first roll, which needs no decision from the player. After a successful move they SHALL choose either Vielä yhdet (roll again) or Taksi (bank and end the turn). Banking before the first roll of the turn SHALL be rejected. Only the active seat SHALL roll, choose or bank; any other seat's game command SHALL be rejected.

#### Scenario: Taxi without rolling
- **WHEN** the active seat chooses Taksi before rolling this turn
- **THEN** the command is rejected

#### Scenario: Wrong seat acts
- **WHEN** a non-active seat sends a roll
- **THEN** the command is rejected and the state is unchanged

### Requirement: Server dice
A roll SHALL produce four dice, each 1–6, from server-side randomness. Clients SHALL NOT supply or influence dice values. The roll SHALL be committed before it is shown to anyone and SHALL be visible to every person in the room.

#### Scenario: Client sends dice values
- **WHEN** a roll command carries dice values
- **THEN** the values are ignored and the server rolls its own dice

### Requirement: Pairings
After a roll, the dice SHALL be offered as the three ways to split four dice into two pairs. Each pair's sum names a pub. For each pairing the server SHALL compute the legal moves (see "Legal moves") and offer them to the active seat as distinct options, without duplicates.

#### Scenario: Three pairings
- **WHEN** the dice are 1, 2, 3, 4
- **THEN** the pairings are (3, 7), (4, 6) and (5, 5)

### Requirement: Pints in hand
A seat SHALL have three pints per turn. A pub can be advanced this turn only if it is not claimed and its pint, if any, is not already on the last round. Advancing a pub that already has a pint SHALL move it one round up. Advancing a pub without one SHALL use a free pint, placed one round above the seat's own coaster there, or on the first round if the seat has no coaster there.

#### Scenario: New pint above coaster
- **WHEN** a seat with a coaster on round 4 of pub 6 advances pub 6 for the first time this turn
- **THEN** a pint is placed on round 5 of pub 6

#### Scenario: No free pint
- **WHEN** all three pints are in pubs 4, 7 and 9 and the roll offers only pub 5
- **THEN** pub 5 cannot be advanced

### Requirement: Legal moves
For a pairing (a, b) the seat SHALL use both sums when both can be advanced together. When only one sum can be advanced, the seat SHALL use that one. When each sum can be advanced alone but not both, because only one free pint remains, the seat SHALL choose one. When a equals b, both steps SHALL go to that pub with one pint, stopping at the last round.

#### Scenario: Both sums usable
- **WHEN** a seat has three free pints and picks the pairing (6, 8)
- **THEN** both pubs 6 and 8 advance one round

#### Scenario: One pint left, two new pubs
- **WHEN** a seat has one free pint, no pint in 5 or 9, and the pairing is (5, 9)
- **THEN** it is offered "5" and "9" as separate options, not both

#### Scenario: Double sum near the end
- **WHEN** the seat's pint is one round below the last round of pub 3 and it picks the pairing (3, 3)
- **THEN** the pint reaches the last round and the second step is lost

### Requirement: Passing out (bust)
When no pairing of a roll has any legal move, the turn SHALL end as Sammuit. All pints SHALL be removed, the seat's coasters SHALL stay where they were before the turn, and play SHALL pass to the next seat. The result SHALL carry one flavour line chosen at random by the server, so every person sees the same line.

#### Scenario: Passing out loses the turn's progress
- **WHEN** a seat that advanced 4 rounds this turn rolls with no legal move
- **THEN** its pints are removed, its coasters are unchanged and the next seat is active

#### Scenario: Same flavour for everyone
- **WHEN** a seat passes out
- **THEN** every person sees the same flavour line

### Requirement: Taking a taxi (banking)
Taksi SHALL replace each pint with the seat's coaster on the pint's round, moving the seat's existing coaster in that pub if there is one. The pints SHALL then be removed and play SHALL pass to the next non-removed seat.

#### Scenario: Coaster moves up
- **WHEN** a seat with a coaster on round 2 of pub 8 takes a taxi with its pint on round 5
- **THEN** its coaster is on round 5 of pub 8

### Requirement: Claiming a regular pub
A seat that takes a taxi with a pint on a pub's last round SHALL claim that pub as its kantapaikka, its regular pub. All other seats' coasters in it SHALL be removed. A claimed pub SHALL never be advanced again in that match by anyone, unless its owner's seat is removed, which reopens it as empty (spec `departures`).

#### Scenario: Claim sweeps rivals
- **WHEN** a seat takes a taxi on the last round of pub 2 while another seat has a coaster on round 1 there
- **THEN** pub 2 is claimed, the rival coaster is removed, and later rolls cannot advance pub 2

### Requirement: Winning
A seat that holds three regular pubs SHALL win at once, as the Kapakkakuningas. When a seat's chosen option leaves it holding, or certain to claim on a taxi, three regular pubs, the match SHALL end without a taxi, and the seat's pints SHALL be banked as a taxi would bank them, so the pubs it completed become its regular pubs. A taxi that completes a third pub SHALL also win. No further game commands SHALL be accepted in that match.

#### Scenario: Third pub completed by a choice
- **WHEN** a seat holding two regular pubs chooses an option that moves a pint onto the last round of a third pub
- **THEN** the match ends with that seat as the winner, without "Vielä yhdet!" or "Taksi!" being offered
- **AND** the third pub is that seat's regular pub and other seats' coasters in it are removed

#### Scenario: Two pubs completed in one turn
- **WHEN** a seat holding one regular pub has pints on the last rounds of two pubs after a choice
- **THEN** the match ends with that seat as the winner holding three regular pubs

#### Scenario: Completing a pub without a third
- **WHEN** a seat holding one regular pub moves a pint onto a pub's last round
- **THEN** the turn continues and the pub is claimed only on a taxi

#### Scenario: Turn log of an instant win
- **WHEN** a match ends this way
- **THEN** the turn log records the turn's rolls and choices and the win

### Requirement: Public state
All game state SHALL be public: dice, pairing options, pints, coasters, claims, the active seat and the turn's choices. Every person, seated or spectating, SHALL receive the same game view. Only the active seat's view SHALL mark the options as selectable.

#### Scenario: Spectator sees options
- **WHEN** the active seat has rolled
- **THEN** a spectator sees the same dice and options, but cannot select them

### Requirement: Turn log
The match SHALL keep a public log of turns recording the seat, each roll, each chosen option, and whether the turn ended with a taxi, passing out, a skip or a win. The log SHALL keep at least the most recent 200 turns and SHALL be part of the game view. The table SHALL show each logged turn as the player, how the turn ended, and the pubs its choices advanced, by name only, without dice or pub numbers.

#### Scenario: Taxi turn in the log
- **WHEN** a seat rolls twice and takes a taxi
- **THEN** the log records both rolls, both choices and the taxi
- **AND** the table shows the player, the taxi and the names of the pubs the choices advanced
