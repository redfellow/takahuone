# snagari/game-rules Specification

## Purpose

Defines how a match of Snägäri is played: sellers at a late-night grill take orders against a stock they only partly see, and ring the bell when too much has been sold.

## Requirements

### Requirement: Cards and menu
The game SHALL have 28 food cards and three gulls. A food card SHALL show one portion of one food and two or three portions of another. A match SHALL serve four foods, one from each of four groups of rarity, chosen at random when it starts.

#### Scenario: A new match
- **WHEN** a match starts
- **THEN** its menu has one food from each group and stays the same for the whole match

### Requirement: The kitchen
A match SHALL seat 2–6 players. Each round SHALL start from a full shuffled deck with one kitchen card for each player. With two players one more card SHALL lie open. All portions on the food cards in the kitchen SHALL be the stock. The first starter SHALL be random.

#### Scenario: Two players
- **WHEN** a round of two players starts
- **THEN** the kitchen has three cards, one of which everyone sees

### Requirement: Hidden cards
A player SHALL see every kitchen card except their own. A spectator, including one who has left the match, SHALL see only the open card. Hidden cards and the order of the deck SHALL NOT leave the server before the bell.

#### Scenario: A second window
- **WHEN** a player watches the same room as a spectator from another browser
- **THEN** no held card is sent there

### Requirement: Taking an order
On their turn a player SHALL either draw a card or ring the bell. When they draw a food card, they SHALL sell one of its two sides, and the other side SHALL NOT count. The turn then passes on. The player who took a card last SHALL answer for the orders.

#### Scenario: Selling one side
- **WHEN** a player sells the side with two portions
- **THEN** two portions of that food are added to the orders and the next player is in turn

#### Scenario: Empty deck
- **WHEN** the deck is empty
- **THEN** the player in turn cannot draw and has to ring

### Requirement: The bell
A player SHALL be able to ring on their turn when there is an order and someone else took the last card. The bell SHALL reveal the kitchen. If more of any one food was ordered than is in stock, the last seller SHALL be scolded; otherwise the caller SHALL be. Selling exactly the stock is not too much.

#### Scenario: One food runs out
- **WHEN** the bell rings with two portions of a food ordered and one in stock, while there is plenty of everything else
- **THEN** the last seller is scolded

#### Scenario: Everything suffices
- **WHEN** the bell rings and no food is oversold
- **THEN** the caller is scolded

### Requirement: Gulls
A drawn gull SHALL make its player turn one earlier order to its card's other side. An order SHALL be turned at most once. If no order can be turned, the gull has no effect; in both cases the player answers for the orders. A gull in the kitchen holds no food: the greedy one cancels every order of three portions, the picky one every order of the third dish, and the sleepy one nothing.

#### Scenario: Turning an order
- **WHEN** a player draws a gull and picks an order of one portion of fries whose card also shows two black sausages
- **THEN** the order is two black sausages and cannot be turned again

#### Scenario: A greedy gull in the kitchen
- **WHEN** the bell rings with the greedy gull in the kitchen
- **THEN** orders of three portions are not counted

### Requirement: Scoldings and the end
The first scolding of a match SHALL be worth one point and each later one a point more. The next round SHALL start from the player after the scolded one. The match SHALL end when someone has at least seven points. The fewest points win, then the fewest scoldings, and then the win is shared.

#### Scenario: The seventh point
- **WHEN** a scolding takes a player to seven points or more
- **THEN** the match ends and the player with the fewest points wins

### Requirement: Guesses
A waiting player SHALL be able to guess secretly whether too much has been sold. A guess SHALL be forgotten when the orders change, be shown at the bell, and not affect points.

#### Scenario: A late guess
- **WHEN** a guess arrives after another card has been dealt with
- **THEN** it is refused with a Finnish message

### Requirement: Skipping and leaving
Skipping a player who has not drawn SHALL pass the turn without changing who answers for the orders. A drawn food card SHALL be sold as its single portion, and a drawn gull SHALL turn the first order it can. Skipping with an empty deck, and removing a player, SHALL deal the round again without a scolding. A match with fewer than two players left SHALL end without a winner.

#### Scenario: Blame after a skip
- **WHEN** a player is skipped and the next one rings
- **THEN** the one who took the last card answers

#### Scenario: Someone leaves
- **WHEN** a player is removed during a round and at least two are left
- **THEN** everyone gets a new kitchen card and points stay as they were
