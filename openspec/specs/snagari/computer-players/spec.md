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
A computer SHALL ring when it finds it likely enough that too much has been sold, and otherwise choose the order that it finds the least likely to be too much. Every choice SHALL be legal.

#### Scenario: Surely too much
- **WHEN** some food is oversold whatever the computer's own card is
- **THEN** it rings

### Requirement: Levels of computers
Computers SHALL play on one of two levels, easy or hard, and a new room SHALL start on easy. The host SHALL be able to change the level in the lobby, and everyone there SHALL see it. A match SHALL keep the level it started with. A hard computer SHALL weigh the odds exactly and count in what the last seller dared to sell. An easy one SHALL do neither, but SHALL NOT misjudge what is certain.

#### Scenario: An ordinary player against an easy computer
- **WHEN** a person who rings at two portions over what they see plays matches of two against an easy computer
- **THEN** they win about half of them

#### Scenario: A guest tries to change the level
- **WHEN** someone other than the host tries to change the level
- **THEN** it stays and they get a Finnish message
