## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: A challenge is shown to everyone
After a challenge the table SHALL show who challenged what, the real card beside the claimed one with the doubted trait marked on both, who was right, and who took and drew how many cards. The card SHALL turn over first, and the verdict SHALL come after it with a sound. With reduced motion everything SHALL be shown at once. The server SHALL NOT wait for the animation.

#### Scenario: A watcher
- **WHEN** a player challenges a card
- **THEN** every player and spectator sees the card face up

#### Scenario: The verdict comes last
- **WHEN** a card has just been challenged
- **THEN** the table shows its back and the challenge for a moment before the card and the verdict
