# game-modes Specification

## Purpose

Lets the host pick the rules a night plays by: the classic rules, the faster Pikakierros (speed) or the slower Varattu pöytä (blocking), where a taxi from a taken round costs a round.

## Requirements

### Requirement: Host picks the game mode
A room SHALL have one game mode: *Perinteinen*, *Pikakierros* or *Varattu pöytä*. A new room SHALL start in *Perinteinen*. Only the host SHALL be able to change the mode, and only in the lobby while no match exists. Every member SHALL see the current mode in the lobby sidebar. Changing the mode SHALL clear every ready mark and stop a running countdown. A ready mark sent while the player still saw an earlier mode SHALL be refused. A saved room without a mode SHALL load as *Perinteinen*.

#### Scenario: Host changes the mode
- **WHEN** the host picks *Pikakierros* while two seated players are ready and the countdown runs
- **THEN** every member sees *Pikakierros*, nobody is ready and the countdown stops

#### Scenario: A lobby choice is pending
- **WHEN** the host picks a different mode or a player picks a different character or drink, and the server response is pending
- **THEN** the other lobby controls keep their appearance

#### Scenario: A ready for the old mode is refused
- **WHEN** a guest taps ready while seeing *Perinteinen*, and the host's change to *Varattu pöytä* reaches the server first
- **THEN** the guest's ready is refused and the guest stays not ready

#### Scenario: Others cannot change the mode
- **WHEN** a member who is not the host sends a mode change
- **THEN** the command is rejected

#### Scenario: No change during a night
- **WHEN** the host sends a mode change while a match exists
- **THEN** the command is rejected

### Requirement: The match keeps its mode
A match SHALL record the room's mode when it starts and play by it to the end. A rematch SHALL use the room's mode. During a match the mode SHALL be shown in the top bar and explained in the rules dialog, and the recap SHALL name it. A saved match without a mode SHALL play *Perinteinen*.

#### Scenario: Rematch keeps the mode
- **WHEN** a *Varattu pöytä* match ends and the host starts a rematch
- **THEN** the new match plays *Varattu pöytä*

### Requirement: Pikakierros jumps over coasters
In *Pikakierros*, each step of a pint SHALL move it to the next round above it that holds no other non-removed player's coaster. Several occupied rounds in a row SHALL be jumped at once. A pint SHALL never pass a pub's last round. A step SHALL be legal exactly when the classic rules allow it. As in the classic rules, when the first step of a double sum reaches the last round, the second step is lost. The move options, their previews and pass-out chances SHALL follow the same rule, and the recap's banked rounds SHALL count every round a pint rose, jumped ones included.

#### Scenario: Jumping one coaster
- **WHEN** in *Pikakierros* a player's pint is on round 2 of pub 7 and another player's coaster is on round 3
- **THEN** advancing pub 7 by one step puts the pint on round 4

#### Scenario: Jumping several coasters
- **WHEN** another two players' coasters are on rounds 1 and 2 of pub 5 and a player with nothing there advances pub 5
- **THEN** the pint lands on round 3

#### Scenario: Classic mode does not jump
- **WHEN** the same move is made in *Perinteinen*
- **THEN** the pint lands on the next round, beside the other player's coaster

### Requirement: A taken place costs a round in Varattu pöytä
In *Varattu pöytä* a taxi SHALL always be accepted when the classic rules accept it. When a taxi, or a choice that wins the match, banks a pint on a round that holds another non-removed player's coaster in the same pub, the player's coaster SHALL land one round lower, and the others' coasters SHALL stay where they are. From the first round nothing SHALL be banked in that pub. A pint SHALL slip only one round, also when the round below is taken. While a taxi would cost a round, the player in turn SHALL be told so beside the buttons. Everyone SHALL see the coaster slip, and the taxi pop-up and the log SHALL name the pubs.

#### Scenario: Taxi from a taken round
- **WHEN** in *Varattu pöytä* a player's pint is on round 4 of pub 6 where another player's coaster also stands on round 4, and the player takes a taxi
- **THEN** the player's coaster is on round 3 and the other player's coaster stays on round 4

#### Scenario: Taken first round
- **WHEN** the taken round is the first one
- **THEN** the player gets no coaster in that pub

#### Scenario: The round below is taken too
- **WHEN** a pint slips from round 5 to round 4, where a third player's coaster stands
- **THEN** both coasters are on round 4

#### Scenario: Moving past keeps everything
- **WHEN** the player rolls again, moves the pint to round 5 and takes a taxi
- **THEN** the player's coaster is on round 5

#### Scenario: Other modes
- **WHEN** the same taxi is taken in *Perinteinen*
- **THEN** both coasters are on round 4
