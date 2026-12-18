# snagari/computer-players Specification

## Purpose

Lets one person try Snägäri alone and lets small groups fill the table with computer sellers that play fairly.

## Requirements

### Requirement: Computer sellers
The host SHALL be able to add computer players up to six seated players. Each SHALL have a name that marks it as a computer and a look of its own.

#### Scenario: Playing alone
- **WHEN** the host adds three computer players and readies up
- **THEN** a match of four starts and the computers play without help

### Requirement: Computers know only what a player knows
A computer SHALL decide only from what a person in its seat would see. It SHALL NOT use its own hidden card or the deck.

#### Scenario: Another hidden card
- **WHEN** two matches differ only in the computer's own card and the order of the deck
- **THEN** the computer makes the same choice in both

### Requirement: Computers weigh the odds
A computer SHALL ring when it finds it likely enough that too much has been sold, counting in what the last seller dared to sell, and otherwise choose the order that is the least likely to be too much. Every choice SHALL be legal.

#### Scenario: Surely too much
- **WHEN** some food is oversold whatever the computer's own card is
- **THEN** it rings
