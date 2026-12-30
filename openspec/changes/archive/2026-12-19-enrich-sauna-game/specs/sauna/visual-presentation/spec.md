## MODIFIED Requirements

### Requirement: A challenge is shown to everyone
After a challenge the table SHALL show who challenged what, the real card beside the claim, who was right, and who took and drew how many cards. The card SHALL turn over first, and the verdict SHALL come after it with a sound. With reduced motion everything SHALL be shown at once. The game SHALL NOT wait for the animation.

#### Scenario: A watcher
- **WHEN** a player challenges a card
- **THEN** every player and spectator sees the card face up

#### Scenario: The verdict comes last
- **WHEN** a card has just been challenged
- **THEN** the table shows its back and the challenge for a moment before the card and the verdict

## ADDED Requirements

### Requirement: Tutorial
The game SHALL offer the shared tutorial. Its lessons SHALL cover the goal, starting a pile, raising a claim, the claim after a 10, challenging, last cards, both kinds of wild cards, identical cards, trophies and the end of the firewood, each when the match first gives a reason to. A lesson SHALL leave the choices of the turn usable. The rules SHALL tell how many copies there are of each card in both modes.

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
