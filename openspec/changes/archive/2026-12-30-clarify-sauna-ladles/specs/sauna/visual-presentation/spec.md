## ADDED Requirements

### Requirement: What a ladle is for
Each player SHALL see beside their hand that an empty hand earns a golden ladle and its points, how many cards are left when at most two are, and after a ladle that the next one wins. Every player's place SHALL show how many ladles a win takes. When a ladle is given, everyone SHALL see who got it and what it is worth.

#### Scenario: One card from a ladle
- **WHEN** a player has one card left
- **THEN** the table tells them that one card separates them from a ladle

#### Scenario: A ladle is given
- **WHEN** nobody challenges a last card
- **THEN** everyone sees who got the ladle, the ten points and the new cards

## MODIFIED Requirements

### Requirement: Tutorial
The game SHALL offer the shared tutorial. Its lessons SHALL cover the goal, starting a pile, raising a claim, the claim after a 10, challenging, last cards, both kinds of wild cards, identical cards, trophies and the end of the firewood, each when the match first gives a reason to. A lesson SHALL leave the choices of the turn usable and SHALL NOT move anything on the table. The rules SHALL tell how many copies there are of each card in both modes.

#### Scenario: Two identical cards
- **WHEN** a learner holds two identical cards
- **THEN** the tutorial tells how many copies of each card there are

#### Scenario: Playing without dismissing
- **WHEN** a learner plays a card while the lesson about that choice is shown
- **THEN** the card is played and the lesson goes away
