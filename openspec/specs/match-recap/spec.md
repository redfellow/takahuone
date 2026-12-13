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
The recap SHALL award short Finnish titles to the player with the most pass-outs and to the player with the most rolls in a single turn. A title SHALL be left out when no player qualifies, and it SHALL be shared when several players tie.

#### Scenario: Nobody passed out
- **WHEN** a match ends and no player passed out
- **THEN** no pass-out title is shown

#### Scenario: Tied pass-outs
- **WHEN** two players both passed out three times and nobody else did more
- **THEN** both receive the pass-out title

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
