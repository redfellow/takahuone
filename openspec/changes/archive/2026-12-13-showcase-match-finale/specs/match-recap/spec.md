## MODIFIED Requirements

### Requirement: Night titles
At match end, the game SHALL show achievement cards for the most pass-outs, the most rolls in a single turn, and the most banked rounds. Each card SHALL name every recipient and show the qualifying count. An award SHALL be omitted when nobody meets its qualifying threshold. Tied players SHALL share a card. Awards SHALL use the same match record and coverage notice as the recap.

#### Scenario: Nobody passed out
- **WHEN** a match ends and no player passed out
- **THEN** no pass-out award is shown

#### Scenario: Tied pass-outs
- **WHEN** two players both passed out three times and nobody else did more
- **THEN** one pass-out card names both players and shows three pass-outs

#### Scenario: Banked rounds
- **WHEN** a player finishes with the highest number of banked rounds
- **THEN** that player's card shows the banked round count, including rounds banked by winning


## ADDED Requirements

### Requirement: Turn achievement awards
Achievers SHALL also receive cards for the most one-roll taxis, the most turns visiting three distinct pubs, and the most comebacks. The largest single-turn regular pub claim SHALL earn a card when it includes at least two pubs. A comeback is a taxi or win immediately after the same player's previous logged turn ended in a pass-out.

#### Scenario: Short taxi
- **WHEN** a player calls a taxi after just one roll
- **THEN** the turn counts toward the one-roll taxi award

#### Scenario: Three pubs in one turn
- **WHEN** a player moves in three distinct pubs during a turn
- **THEN** the turn counts toward the pub tour award, including a turn that ends in a pass-out

#### Scenario: Comeback after a pass-out
- **WHEN** a player passes out and then banks rounds on their next turn
- **THEN** they earn one comeback even if other players took turns in between
