## ADDED Requirements

### Requirement: The player in turn stands out
During a match the turn panel SHALL open with a band that names the player in turn: "Vuorossa: <nimi>" in that player's colour for everyone else, and "Sinun vuorosi" on solid gold for the player in turn. The band SHALL say what the turn waits for and SHALL keep one height whatever the name. It SHALL show "Kierros <n>", which starts from 1 and grows each time the turn comes back to the player who began the night, or passes their removed seat. On phones the band SHALL show the player's coaster. The card of the player in turn SHALL take their colour, a gold ring and the tag "Vuorossa". While a player is passing out, the band and the tag SHALL stay with them.

#### Scenario: Another player's turn on a phone
- **WHEN** the turn is Kalle's and Maija looks at the match on a phone
- **THEN** the band shows Kalle's coaster and "Vuorossa: Kalle" in Kalle's colour, beside the options

#### Scenario: Own turn
- **WHEN** the turn comes to the viewer
- **THEN** the band turns gold and reads "Sinun vuorosi"

#### Scenario: Lap counter
- **WHEN** each of three players has had two turns
- **THEN** everyone sees "Kierros 3" in the band

#### Scenario: Long name
- **WHEN** the player in turn has a 24-character name
- **THEN** the band keeps its height and the board does not move

### Requirement: Spectators in sight
During a match and on its final board, everyone SHALL see who is watching: "Katsomossa" with the number of connected people without a seat in the match, and each one's coaster and name beside the players. A spectator SHALL see themself marked "(sinä)". Phones SHALL also show the number and up to five of the coasters on the board's empty upper corner, since the list is below the screen there. With nobody watching, nothing SHALL be shown.

#### Scenario: A spectator arrives
- **WHEN** Anneli opens the link of a running match
- **THEN** everyone sees "Katsomossa 1" with Anneli's coaster and name

#### Scenario: A spectator leaves
- **WHEN** the only spectator closes the page
- **THEN** "Katsomossa" disappears

## MODIFIED Requirements

### Requirement: Pairings keep their places
Every roll SHALL show three pairing boxes, one per way to split the dice, in the same order. A pairing with no legal move SHALL stay visible, greyed out and unselectable, with each pair's reason. A pairing whose sums can each be played alone, but not together, SHALL offer both sums as separate picks within its box. The two picks SHALL be separate tiles with "tai" on a line of its own between them, readable but quieter than the sums. "tai" SHALL NOT take the pointer from the picks. A box SHALL NOT react to the pointer of someone who cannot choose. Pairings that lead to the same move SHALL each stay selectable and make that move.

#### Scenario: Blocked pairing stays
- **WHEN** a seat has pints in 5, 7 and 9 and rolls 2, 3, 4 and 5
- **THEN** three boxes show 5+9, 6+8 and 7+7, and the 6+8 box is greyed out with "Ei vapaata tuoppia" and cannot be chosen

#### Scenario: Either sum but not both
- **WHEN** a seat has one free pint, no pint in 5 or 9, and a pairing is (5, 9)
- **THEN** that pairing's box offers 5 and 9 as two separate picks with "tai" between them

#### Scenario: Pointer crosses "tai"
- **WHEN** the player in turn moves the pointer from the upper pick over "tai" to the lower one
- **THEN** one of the two picks stays pointed at all the way
