# sauna/visual-presentation Specification

## Purpose

Defines what the table shows, so that a claim can be read at a glance and doubted in time, on a desktop and on a phone.

## ADDED Requirements

### Requirement: The table at a glance
The table SHALL show the top claim and who made it, the number of cards in the pile and the latest earlier claims, how many cards can still be drawn, the trophies left, and each player's hand size, trophies and points. It SHALL show whose turn it is, and while a last card is open, whom the match waits for.

#### Scenario: A new claim
- **WHEN** a player claims birch 5
- **THEN** everyone sees the claim in words and with the suit's picture, and whose turn is next

### Requirement: Only legal choices
The player in turn SHALL pick a card and a claim, and only legal claims SHALL be offered. They SHALL see whether the claim is true, and nobody else SHALL. They may choose during the pause but not play before it is over. Buttons for both kinds of challenge SHALL be enabled for everyone who may challenge, and only for them.

#### Scenario: Choosing in advance
- **WHEN** the next player picks a card and a claim during the pause
- **THEN** the time left is shown, and the choice can be played as soon as it is over

### Requirement: A challenge is shown to everyone
After a challenge the table SHALL show who challenged what, the real card beside the claim, who was right, and who took and drew how many cards.

#### Scenario: A watcher
- **WHEN** a player challenges a card
- **THEN** every player and spectator sees the card face up

### Requirement: Phones, motion and sound
On a phone the claim, the hand and the choices of a turn SHALL fit on one screen at 375 × 740 pixels with a hand of six, and nothing SHALL make the page scroll sideways. With reduced motion nothing SHALL move. Suits and wild cards SHALL be told apart by picture and text, not by colour alone. Sounds SHALL follow the volume setting.

#### Scenario: A phone
- **WHEN** the player in turn has six cards on a phone that is 375 pixels wide
- **THEN** the claim, the cards and both the play and the pass button are in sight without scrolling

### Requirement: The result
At the end the table SHALL say why the match ended and who won, and list each player's cards won, trophies, cards in hand and total. The host SHALL be able to start a new match or return to the lobby.

#### Scenario: A finished match
- **WHEN** the firewood runs out
- **THEN** everyone sees the winner and how each total is made up
