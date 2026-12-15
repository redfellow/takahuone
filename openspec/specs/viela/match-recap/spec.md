# match-recap Specification

## Purpose

Closes a match with an "Illan tilastot" recap of the night, so players have a funny, shareable summary of who drank boldly and who passed out.

## Requirements

### Requirement: Night recap at match end
When a match ends for any reason (a winner, the host ending it, or too few players left), every viewer SHALL see an "Illan tilastot" recap under the final board, with one row per seated player in seat order.

#### Scenario: Recap after a crowning
- **WHEN** a player is crowned Kapakkakuningas
- **THEN** players and spectators see "Illan tilastot" with a row for every player who held a seat

#### Scenario: Recap after the host ends early
- **WHEN** the host ends the match with "Lopeta peli"
- **THEN** the recap shows the night so far

### Requirement: Recap figures
Each recap row SHALL show the player's regular pubs, how many times they passed out, how many rounds they banked with a taxi, and their most rolls in a single turn.

#### Scenario: Figures from a short night
- **GIVEN** a player whose turns were a three-roll taxi that advanced four rounds, a pass-out after two rolls, and a five-roll taxi that advanced six rounds and claimed one pub
- **WHEN** the recap shows
- **THEN** that player's row shows 1 regular pub, 1 pass-out, 10 banked rounds and 5 as the most rolls in a turn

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

### Requirement: Recap from the match record
The recap SHALL be computed from the match record that every viewer already receives, so a spectator or a refreshed page shows the same figures as the players. When the record no longer holds the whole night, the recap SHALL say that it covers the latest turns only.

#### Scenario: Refresh at the end
- **WHEN** a player reloads the page after the match ended
- **THEN** the recap shows the same figures as before the reload

### Requirement: Recap under the final board
At match end, "Illan tilastot" SHALL show below the final board and turn panel, spanning the table's full width, with the players' rows side by side where space allows. The side panel SHALL keep the players and the log.

#### Scenario: Desktop recap
- **WHEN** a match ends on a desktop window
- **THEN** the recap sits under the final board across the table's width, not in the side panel

#### Scenario: Phone recap
- **WHEN** a match ends on a 375 px wide screen
- **THEN** the recap follows the final board in one column, each player's row full width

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

### Requirement: Turn tempo awards
Hidas nautiskelija SHALL go to the longest completed turn lasting at least two minutes. Kulauttaja SHALL go to the shortest completed turn lasting under twenty seconds. Each SHALL name only one recipient and show the winning duration. Exact ties SHALL go to the earliest qualifying turn in the retained log.

#### Scenario: Inclusive and exclusive thresholds
- **WHEN** the slowest turn takes exactly two minutes and another turn takes exactly twenty seconds
- **THEN** the two-minute turn is eligible for Hidas nautiskelija and the twenty-second turn is ineligible for Kulauttaja

#### Scenario: Several players qualify
- **WHEN** two people complete turns under twenty seconds
- **THEN** only the person with the fastest turn receives Kulauttaja

### Requirement: Turn duration coverage
Turn duration SHALL run from the start of the active turn through its completion by taxi, win, or pass-out. Skipped and removed turns, and turns whose start time is unknown, SHALL be ineligible for tempo awards.

#### Scenario: A match saved before timing was recorded
- **WHEN** a match includes a saved turn without timing data
- **THEN** the result stays in the match history but does not qualify for either tempo award
