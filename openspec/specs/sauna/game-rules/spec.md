# sauna/game-rules Specification

## Purpose

Defines how a match of the sauna game is played: face-down cards with rising claims, challenges that check one trait, last cards that earn trophies, and the points.

## Requirements

### Requirement: Cards and setup
The full deck SHALL have 100 cards: the numbers 1–10 in three suits, birch, tar and eucalyptus, three copies of each; five wild-suit cards, which are of every suit and have no number; and five wild-number cards, which have every number and no suit. The short deck SHALL have 66 cards: two copies of each numbered card and three of each wild. A match SHALL seat 2–6 players. Each SHALL get six cards, and a random player SHALL start.

#### Scenario: A new match
- **WHEN** a match of four starts in the full mode
- **THEN** everyone has six cards, 48 cards can be drawn, three trophies are on the table and there is no pile

### Requirement: Choosing the length
The host SHALL be able to choose between the full and the short mode in the lobby. A change SHALL clear everyone's readiness. Others SHALL see the choice but not be able to make it, and it SHALL NOT change during a match.

#### Scenario: Changing the length
- **WHEN** the host picks the short mode while a guest is ready
- **THEN** everyone sees the new length and the guest must ready up again

### Requirement: A turn
The player in turn SHALL either play one card face down and claim a number and a suit for it, true or not, or pass and draw one card. The first claim of a pile SHALL be 1–3 in any suit. Each later claim SHALL be a higher number in the same suit, except that a claim of 10 is followed by 1–3 in the same suit. Any other claim SHALL be refused, whatever the card is. The turn SHALL go to the next player.

#### Scenario: A rising claim
- **WHEN** the top claim is tar 7
- **THEN** only tar 8, 9 and 10 can be claimed

#### Scenario: After a ten
- **WHEN** the top claim is tar 10
- **THEN** only tar 1, 2 and 3 can be claimed

#### Scenario: An illegal claim
- **WHEN** the player in turn claims birch 4 for the first card of a pile
- **THEN** the claim is refused and the match is unchanged

### Requirement: Challenges
Any player other than the one who played the top card SHALL be able to challenge it at any time, also after a pass, by naming either its number or its suit as wrong. Only the named trait SHALL be checked. A wild card SHALL always be wrong in the trait it lacks and right in the other. The challenged card SHALL be shown to everyone. The winner of the challenge SHALL take every card of the pile as points, without anyone seeing the other cards. The loser SHALL draw two cards and start a new pile.

#### Scenario: The named trait is wrong
- **WHEN** a tar 7 was claimed to be tar 3 and somebody challenges the number
- **THEN** the challenger gets the pile, and the card's player draws two cards and starts the next pile

#### Scenario: The other trait is wrong
- **WHEN** a tar 7 was claimed to be tar 3 and somebody challenges the suit
- **THEN** the card's player gets the pile, and the challenger draws two cards and starts the next pile

#### Scenario: A wild number
- **WHEN** a wild-number card is challenged on its suit
- **THEN** the challenger wins

### Requirement: Time to challenge
With three or more players, the next card or pass SHALL be refused for three seconds after a card is played. A challenge SHALL be accepted during that time. There SHALL be no such pause after a pass or a challenge, or between two players.

#### Scenario: Too quick
- **WHEN** the next player plays two seconds after the previous card
- **THEN** the card is refused and the match is unchanged

#### Scenario: A challenge during the pause
- **WHEN** a third player challenges one second after the card
- **THEN** the challenge is resolved at once

### Requirement: Answers to a last card
When a player plays the last card of their hand, nobody SHALL play or pass until every other player has challenged it or let it be, in any order. The match SHALL wait for a player who has yet to answer.

#### Scenario: Waiting for answers
- **WHEN** one of three players has played their last card and one of the other two has let it be
- **THEN** the match waits for the third, and the next player cannot play yet

### Requirement: What a last card earns
If everyone lets a last card be, its player SHALL take a trophy and draw six cards. The pile SHALL stay, its top card SHALL no longer be open to a challenge, and the next player goes on from the claim. If the card is challenged and its player wins, they SHALL take the pile and a trophy and draw six cards. If its player loses, play SHALL go on as after any challenge.

#### Scenario: Nobody doubts
- **WHEN** all other players let the last card be
- **THEN** its player has one trophy and six cards, and the next player must claim higher in the same suit

#### Scenario: Doubted in vain
- **WHEN** a last card is challenged on a trait that is right
- **THEN** its player gets the pile, a trophy and six cards, and the challenger draws two cards and starts a new pile

#### Scenario: Caught
- **WHEN** a last card is challenged on a trait that is wrong
- **THEN** there is no trophy, and its player draws two cards and starts a new pile

### Requirement: The end
The match SHALL end at once when a player takes their second trophy, when the third trophy is taken, or when the cards that can be drawn run out. Nobody SHALL draw more cards than there are, and a trophy that ends the match SHALL end it before anyone draws. The number of cards that can be drawn SHALL depend on the mode and the number of players: 44, 46, 48, 50 and 52 for two to six players in the full mode, and 20, 22, 24, 26 and 28 in the short mode.

#### Scenario: Second trophy
- **WHEN** a player takes their second trophy
- **THEN** the match ends and they win, whatever the points are

#### Scenario: The stove goes out
- **WHEN** the loser of a challenge should draw two cards and one is left
- **THEN** they draw one, and the match ends

### Requirement: Scoring
Unless somebody won with two trophies, each player SHALL score 1 point for each card won and 10 for each trophy, less 1 for each card in their hand. The most points SHALL win, and players who tie for the most SHALL share the win.

#### Scenario: Points
- **WHEN** the match ends and a player has 24 won cards, one trophy and four cards in hand
- **THEN** they score 30 points

### Requirement: Hidden cards
A player SHALL see only their own hand. Nobody, spectators included, SHALL be sent what the cards in the pile, the draw deck, other hands or won piles are, except a card that has been challenged.

#### Scenario: Truth and lie look alike
- **WHEN** two matches differ only in which card was played under the same claim
- **THEN** the other players and the spectators are sent the same view in both

### Requirement: Absent players
The host SHALL be able to skip an absent player: they pass, or let a last card be. When a player is removed, their hand, points and trophies SHALL leave the match, and their trophies SHALL be free to take again. A card of theirs on top of the pile SHALL stay but no longer be open to a challenge. A match left with one player SHALL end without a winner, and so SHALL a match that the host ends.

#### Scenario: The one who was to answer leaves
- **WHEN** the only player who has yet to answer a last card is removed
- **THEN** the card stands and its player takes the trophy

### Requirement: Unnoticed lies stay secret
While a match goes on, nobody SHALL be sent how often a player has lied or any other figure that is worked out from hidden cards. After a match that ended with a winner, the achievements MAY tell them.

#### Scenario: During the match
- **WHEN** a player has lied several times without being caught
- **THEN** nothing that the others are sent tells it before the match ends
