# sauna/visual-presentation Specification

## Purpose

Defines what the table shows, so that a claim can be read at a glance and doubted in time, on a desktop and on a phone.

## Requirements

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
After a challenge the table SHALL show who challenged what, the real card beside the claimed one with the doubted trait marked on both, who was right, and who took and drew how many cards. The card SHALL turn over first, and the verdict SHALL come after it with a sound. With reduced motion everything SHALL be shown at once. The server SHALL NOT wait for the animation.

#### Scenario: A watcher
- **WHEN** a player challenges a card
- **THEN** every player and spectator sees the card face up

#### Scenario: The verdict comes last
- **WHEN** a card has just been challenged
- **THEN** the table shows its back and the challenge for a moment before the card and the verdict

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

### Requirement: Tutorial
The game SHALL offer the shared tutorial. Its lessons SHALL cover the goal, starting a pile, raising a claim, the claim after a 10, challenging, last cards, both kinds of wild cards, identical cards, trophies and the end of the firewood, each when the match first gives a reason to. A lesson SHALL leave the choices of the turn usable and SHALL NOT move anything on the table. The rules SHALL tell how many copies there are of each card in both modes.

#### Scenario: Two identical cards
- **WHEN** a learner holds two identical cards
- **THEN** the tutorial tells how many copies of each card there are

#### Scenario: Playing without dismissing
- **WHEN** a learner plays a card while the lesson about that choice is shown
- **THEN** the card is played and the lesson goes away

### Requirement: Achievements
The final standings SHALL include humorous achievements in Finnish for what players did during the match, each with its holders and the reason it was given. An achievement for the most of something SHALL go only to a sole leader who passed its minimum. Others SHALL be shared by everyone who met the condition. Achievements SHALL not affect the result, and a match that ended without a winner SHALL give none.

#### Scenario: The biggest liar
- **WHEN** a match ends and one player lied about more cards than anyone else, and at least five
- **THEN** they alone get the achievement for it, with the number of lies

#### Scenario: Never caught
- **WHEN** a match ends and a player lied at least four times without being caught
- **THEN** they get an achievement that tells so

### Requirement: The way on from the standings
The host's buttons for a new match and the lobby SHALL stay on screen however many achievements there are.

#### Scenario: Many achievements on a phone
- **WHEN** the final standings are longer than the screen
- **THEN** the host sees both buttons without scrolling

### Requirement: One place to look at
The stove, the top claim, the challenge buttons and the time that the next card has to wait SHALL stand together. After a challenge, a new claim SHALL take the place of the verdict, and one line SHALL tell what the previous card was and who took and drew cards.

#### Scenario: A claim after a verdict
- **WHEN** the loser of a challenge plays a card
- **THEN** the claim takes the place of the verdict, and one line tells about the previous card

### Requirement: Time to challenge
The countdown of the pause SHALL tell that the next card has to wait, not that challenging ends. After it, everyone who may still challenge SHALL be told so.

#### Scenario: Doubting after the pause
- **WHEN** the pause is over and nobody has played
- **THEN** the other players see that the card can still be doubted, and the buttons work

### Requirement: The card tells the verdict first
While a challenged card is turning, hands, points, firewood, the turn and the room's news line SHALL NOT show the outcome, unless motion is reduced. A challenge that ends the match SHALL be shown before the standings.

#### Scenario: Nothing gives the verdict away
- **WHEN** the challenged card is still turning
- **THEN** every hand and total look as they did before the challenge, and nobody is called to their turn

#### Scenario: The last challenge of a match
- **WHEN** a challenge uses up the firewood
- **THEN** everyone sees the card and the verdict before the standings

### Requirement: What a ladle is for
Each player SHALL see beside their hand that an empty hand earns a golden ladle and its points, how many cards are left when at most two are, and after a ladle that the next one wins. Every player's place SHALL show how many ladles a win takes. When a ladle is given, everyone SHALL see who got it and what it is worth.

#### Scenario: One card from a ladle
- **WHEN** a player has one card left
- **THEN** the table tells them that one card separates them from a ladle

#### Scenario: A ladle is given
- **WHEN** nobody challenges a last card
- **THEN** everyone sees who got the ladle, the ten points and the new cards

### Requirement: Half-truths
A wild card SHALL show an asterisk above every suit or every number that it counts as. Its name SHALL say which trait always holds. The rules and the card's lesson SHALL tell which trait never does.

#### Scenario: A wild-suit card in the hand
- **WHEN** a player holds a wild-suit card
- **THEN** it shows an asterisk and the three scents, and its name says that the scent holds
