# sauna/computer-players Specification

## Purpose

Lets one person try the game alone and lets small groups fill the table with computer players that play fairly.

## Requirements

### Requirement: Computer players
The host SHALL be able to add computer players in the lobby, up to six seated players. Each SHALL have a name that marks it as a computer and a look of its own.

#### Scenario: Playing alone
- **WHEN** the host adds two computer players and readies up
- **THEN** a match of three starts, and the computers play, challenge and answer last cards without help

### Requirement: Computers know only what players know
A computer player SHALL decide only from its own hand and what everyone can see. It SHALL NOT use the real cards of the pile, the draw deck or other hands.

#### Scenario: Same table, other cards
- **WHEN** two matches look the same from a computer's seat but hide different cards
- **THEN** the computer makes the same choice in both

### Requirement: Computers leave time for people
A computer player SHALL NOT play or pass during the pause after a card, however short a pace the deployment sets. After a challenge or a trophy it SHALL wait long enough for people to see what happened before it takes its turn.

#### Scenario: A hurried deployment
- **WHEN** the deployment sets a pace of 10 milliseconds and a card is played at a table of three
- **THEN** no computer plays or passes for three seconds, and the match goes on after that

### Requirement: Computers play whole matches
Computer players SHALL always make legal moves. They SHALL mix honest cards, lies and passes, and challenge more readily when a claim is unlikely or a trophy is at stake. Cards that earlier challenges have shown SHALL count when they judge a claim.

#### Scenario: Computers alone
- **WHEN** computer players play whole matches with 2–6 seats in both modes
- **THEN** every move is legal, every match ends, and every card is accounted for

#### Scenario: All copies seen
- **WHEN** challenges have shown every copy of the card that is claimed
- **THEN** a computer player is more likely to challenge the claim than if it had seen none
