# kaamoskuume/game-rules Specification

## Purpose

Defines how a match of Kaamoskuume is played: prospectors share one torch supply, dig hidden gold along a trail, and keep only what they carry back to the cabin before the torches go out.

## Requirements

### Requirement: Match setup
A match SHALL seat 2–6 players and last three expeditions. For two players the trail SHALL start with 32 gold pieces in four levels of eight, in level order from the cabin outwards and in random order within each level. Level 1 SHALL hold the values 0–3, level 2 the values 4–7, level 3 the values 8–11 and level 4 the values 12–15, each value twice. The server SHALL choose the first player at random.

#### Scenario: A new match
- **WHEN** a match of two starts
- **THEN** the first eight spaces hold level 1 gold, the next eight level 2, then level 3 and level 4, and every value from 0 to 15 occurs exactly twice

#### Scenario: Start of an expedition
- **WHEN** an expedition of two players starts
- **THEN** the torch supply is 25, every player is in the cabin facing the trail, and nobody carries anything

### Requirement: Bigger groups bring more
Each player after the second SHALL add two pieces to every level without changing the level's average value, and five torches to the supply of every expedition. A player who leaves during a match SHALL NOT change them.

#### Scenario: Four players
- **WHEN** a match of four starts
- **THEN** the trail has 48 gold pieces, twelve of each level, and every expedition starts with 35 torches

### Requirement: Torches burn at the start of a turn
When a player's turn starts, the torch supply SHALL fall by the number of gold pieces they carry beyond the first, but not below 0. Gold already brought to the cabin SHALL NOT count. The reduced supply SHALL be visible before the player decides anything.

#### Scenario: Carrying three pieces
- **WHEN** the turn of a player who carries three pieces starts with 10 torches left
- **THEN** 8 torches are left before the player acts

#### Scenario: More pieces than torches
- **WHEN** the turn of a player who carries three pieces starts with 1 torch left
- **THEN** the supply is 0 and this is the last turn of the expedition

#### Scenario: Gold in the pocket
- **WHEN** the turn of a player who carries one piece starts
- **THEN** no torch burns

### Requirement: Turning back
A player on the trail who has not yet turned back SHALL choose, together with the roll, whether to turn back towards the cabin or keep going. A player SHALL be able to turn back only once per expedition and SHALL NOT turn outwards again. A player still in the cabin cannot turn back.

#### Scenario: Turning back
- **WHEN** a player on the trail rolls and chooses to turn back
- **THEN** they move towards the cabin on this roll and on every later roll of the expedition

#### Scenario: Turning back in the cabin
- **WHEN** a player who has not left the cabin in this expedition sends a roll that turns back
- **THEN** it is rejected and the match is unchanged

### Requirement: Rolling and moving
The player SHALL roll two dice whose faces are 1, 1, 2, 2, 3 and 3, and move their sum, plus the steps their gear adds, less the number of pieces they carry beyond the first, but at least 0 spaces. Spaces held by other players SHALL be jumped over without being counted. A player who passes the end of the trail SHALL stop on the last free space, and a player who moves back past the first space SHALL be in the cabin.

#### Scenario: Heavy load
- **WHEN** a player who carries three pieces rolls a total of 4 in the first expedition
- **THEN** they move two spaces

#### Scenario: Too heavy to move
- **WHEN** a player who carries four pieces rolls a total of 3 in the first expedition
- **THEN** they stay where they are and may still dig there

#### Scenario: Jumping over another player
- **WHEN** a player moves two spaces and another player stands on the next space
- **THEN** they land three spaces ahead

#### Scenario: End of the trail is taken
- **WHEN** a roll would take a player past the last space and another player stands on it
- **THEN** they stop on the last free space before it

### Requirement: Gear for later expeditions
Every player SHALL wear a beanie (pipa) on the second expedition and snowshoes (lumikengät) as well on the third. Each item SHALL add one step to every roll of that expedition.

#### Scenario: Third expedition
- **WHEN** a player who carries one piece rolls a total of 4 in the third expedition
- **THEN** they move six spaces

### Requirement: No free space to move to
A player whose movement finds no free space ahead SHALL stay where they are. A player who cannot leave the cabin because no space on the trail is free SHALL count as having returned for that expedition, so that the match always goes on.

#### Scenario: Crowded short trail
- **WHEN** a player in the cabin rolls and every space of the trail is held by another player
- **THEN** they count as returned and the turn passes on

### Requirement: Digging
After moving to or staying on a space of the trail, a player SHALL be able to leave it as it is, take the gold piece there, or, on an empty pit while carrying gold, drop one carried piece of their choice. Taking gold SHALL leave an empty pit, and dropped gold SHALL replace the pit. There SHALL be no limit to how many pieces a player carries. When nothing can be taken or dropped, the turn SHALL end by itself.

#### Scenario: Taking gold
- **WHEN** a player on a gold piece takes it
- **THEN** they carry it, the space becomes an empty pit and the turn ends

#### Scenario: Lightening the load
- **WHEN** a player on an empty pit drops one of their three pieces
- **THEN** the piece lies on that space, they carry two, and the turn ends

#### Scenario: Empty pit with empty pockets
- **WHEN** a player who carries nothing lands on an empty pit
- **THEN** the turn passes on without asking them anything

### Requirement: Safe in the cabin
A player who reaches the cabin SHALL keep the gold they carried, and it SHALL stop burning torches. They SHALL have no more turns in that expedition.

#### Scenario: Back home
- **WHEN** a player carrying two pieces reaches the cabin while others are still out
- **THEN** the two pieces are safe and turns pass over that player until the next expedition

### Requirement: End of an expedition
An expedition SHALL end when every player is back in the cabin, or when the turn during which the torch supply is 0 has been played to its end. A player who reaches the cabin on that last turn SHALL be safe.

#### Scenario: Last turn
- **WHEN** the torches run out at the start of a player's turn and that player then reaches the cabin
- **THEN** their gold is safe and the expedition ends

#### Scenario: Caught outside
- **WHEN** the expedition ends while a player is on the trail
- **THEN** the wolves chase them to the cabin and they lose everything they carried on this expedition, but nothing they brought back earlier

### Requirement: Lost gold is buried at the far end
Gold lost to the wolves SHALL be laid at the far end of the trail in stashes of at most three gold pieces. Players SHALL lay theirs in order of distance, the one nearest the cabin first, each continuing the stash the previous player left unfinished. A stash that a player carried SHALL stay together, so a new stash is started when it does not fit.

#### Scenario: Two players caught
- **WHEN** the nearer player loses two pieces and the farther player loses two
- **THEN** the trail ends with a stash of three and a stash of one

#### Scenario: Carried stash
- **WHEN** a player loses a single piece and then a stash of three
- **THEN** the trail ends with a stash of one and the same stash of three

### Requirement: Choosing the burial order
A player who loses gold SHALL choose the order in which their pieces are laid. They SHALL NOT be asked when the order makes no visible difference, or after the last expedition. The host SHALL be able to skip an absent player's choice, which lays the pieces in the order they were picked up.

#### Scenario: Different levels lost
- **WHEN** a player loses a level 1 piece and a level 3 piece in the first expedition
- **THEN** the match waits for them to choose the order

#### Scenario: Same level lost
- **WHEN** a player loses two single pieces of level 2
- **THEN** the pieces are laid without asking

### Requirement: Stashes count as one piece
A stash SHALL be taken, carried and dropped as a whole and SHALL count as one piece for torches and movement. Every gold piece in it SHALL count in the score.

#### Scenario: Carrying a stash
- **WHEN** a player carries a single piece and a stash of three
- **THEN** their turn burns one torch and their roll is reduced by one

### Requirement: Closing the trail
After the lost gold is laid, every empty pit SHALL be removed and the remaining gold moved together in the same order. If no gold is left on the trail, the match SHALL end there and be scored.

#### Scenario: Shorter trail
- **WHEN** an expedition ends with five empty pits on the trail
- **THEN** the next expedition's trail has no gaps and keeps the order of the gold that was left

### Requirement: The turn order is drawn for each expedition
At the start of every expedition the server SHALL draw a new random turn order. A player who has not started an expedition of the match yet SHALL start before anyone starts a second one, and nobody SHALL start two expeditions in a row. The table SHALL list the players in the turn order, the starter first.

#### Scenario: Three players
- **WHEN** a match of three players is played to its end
- **THEN** each of them has started one expedition

#### Scenario: Two players
- **WHEN** a match of two players is played to its end
- **THEN** the starter changes for every expedition

#### Scenario: The player list
- **WHEN** a new expedition starts
- **THEN** the player in turn is first on the list, whatever the order of the lobby was

### Requirement: Winning
After the last expedition, the player with the highest total value of gold brought to the cabin SHALL win. A tie SHALL go to the tied player with the most level 4 gold pieces, then level 3, level 2 and level 1. Players still tied SHALL share the win.

#### Scenario: Tie on points
- **WHEN** two players tie on points and one of them has more level 4 gold
- **THEN** that player wins alone

#### Scenario: Full tie
- **WHEN** two players tie on points and on the number of pieces at every level
- **THEN** both are winners

### Requirement: Gold values stay hidden
The value of gold on the trail, carried, or brought back on the expedition under way SHALL NOT be present in anything sent to any player or spectator. Levels and the number of pieces in a stash SHALL be public. When an expedition ends, the values of the gold brought back on it SHALL be shown to everyone.

#### Scenario: Carrier looks at their own gold
- **WHEN** a player carries gold
- **THEN** the data sent to them, to the others and to spectators contains its level but not its value

#### Scenario: End of the expedition
- **WHEN** an expedition ends
- **THEN** everyone receives the values of the gold that was brought back on it, and no values of gold that is still on the trail

### Requirement: Skipping an absent player's turn
The host SHALL be able to skip the turn of a player who is offline or idle, under the shared rules for skipping. A skipped player SHALL stay where they are without rolling or digging. The torches burnt at the start of the turn SHALL stay burnt.

#### Scenario: Skipped on the trail
- **WHEN** the host skips the turn of an offline player who carries two pieces
- **THEN** that player stays in place with both pieces and the turn passes on

### Requirement: Removing a player
When a player is removed from a match, their place on the trail SHALL become free and the gold they brought back SHALL leave the match. Gold they carried SHALL be buried first when the expedition ends. The match SHALL continue while at least two players remain, and otherwise end without a winner.

#### Scenario: Removed while carrying
- **WHEN** a player who carries two pieces is removed from a match of four
- **THEN** the others play on, and the two pieces lie at the far end of the trail in the next expedition

#### Scenario: Too few left
- **WHEN** a player is removed from a match of two
- **THEN** the match ends without a winner

### Requirement: Host ends the match
When the host ends a running match, it SHALL end without a winner.

#### Scenario: Ended early
- **WHEN** the host ends the match during the second expedition
- **THEN** the match is over and nobody is named the winner
