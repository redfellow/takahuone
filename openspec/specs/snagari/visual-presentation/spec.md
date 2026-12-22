# snagari/visual-presentation Specification

## Purpose

Defines what Snägäri's table shows, so that each seller can count, choose and understand the verdict on a desktop or a phone.

## Requirements

### Requirement: The kitchen and the board
The table SHALL show every player with their points and their kitchen card, and the viewer's own card face down. For each dish the board SHALL show how much has been ordered and how much of it the viewer can see, and mark dishes ordered beyond what they see: one portion over in yellow as a maybe, and two or more over in red, both with the number over. Orders that a visible gull cancels SHALL be marked and left out of the sums. A spectator's board SHALL NOT hint at the stock.

#### Scenario: Ordered beyond sight
- **WHEN** one portion more of a dish has been ordered than the viewer sees in the kitchen
- **THEN** the dish is yellow and says that it is one over, maybe, and the board reminds that the viewer's own card is not counted

### Requirement: Dishes are told apart
Each dish SHALL have a colour of its own that stays the same from match to match, and SHALL also be told by its picture, its number of portions and, on the board, its name.

#### Scenario: A drawn order
- **WHEN** a player draws a food card
- **THEN** both choices show the food's picture, name and number of portions

### Requirement: The bell's result
After a bell each viewer SHALL see who rang, who was scolded and for how much, every dish's orders and stock, all kitchen cards, the orders and who guessed right. It SHALL stay until the viewer closes it, and nobody else waits for that.

#### Scenario: After the bell
- **WHEN** a player rings the bell
- **THEN** everyone at the table sees the revealed kitchen and the verdict

### Requirement: Phones and reduced motion
On a 390-pixel-wide screen a table of six SHALL fit without sideways scrolling, and the choices of the player in turn SHALL stay in sight. With reduced motion nothing SHALL move.

#### Scenario: Six on a phone
- **WHEN** it is a player's turn in a match of six on a phone
- **THEN** they can draw a card without scrolling

### Requirement: Explaining the game
The lobby SHALL show the rules in a few lines, and a tutorial SHALL explain each kind of choice when the player first meets it.

#### Scenario: First order
- **WHEN** a player with the tutorial on draws their first food card
- **THEN** a tip explains that only the sold side counts
