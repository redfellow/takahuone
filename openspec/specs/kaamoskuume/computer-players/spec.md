# kaamoskuume/computer-players Specification

## Purpose

Lets one person try Kaamoskuume alone and lets small groups fill the table with computer prospectors that play fairly.

## Requirements

### Requirement: Computer prospectors
The host SHALL be able to add computer players in the lobby under the shared rules for games that support them, up to six seated players. Each SHALL have a name that marks it as a computer and a look of its own.

#### Scenario: Playing alone
- **WHEN** the host adds three computer players and readies up
- **THEN** a match of four starts and the computers play their turns without help

### Requirement: Computers know only what players know
A computer player SHALL decide only from what any player at the table can see. It SHALL NOT use hidden gold values.

#### Scenario: Same table, other values
- **WHEN** two matches look the same to the players but hide different gold values
- **THEN** a computer player makes the same choice in both

### Requirement: Computers play to get home
A computer player SHALL always make a legal choice. It SHALL weigh its distance from the cabin and its load against the torches left when it decides whether to turn back or take more gold. Computers SHALL differ in how much they dare to carry, and a computer at the end of the trail SHALL turn back.

#### Scenario: Computers alone
- **WHEN** computer players play whole matches with 2–6 seats
- **THEN** every choice is legal and every match ends after its expeditions with all gold pieces accounted for
