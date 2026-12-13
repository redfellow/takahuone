# Spec Delta

## Purpose

Present the Tampere pub-crawl board with build-up and payoff: dice thrown on the bar, beer that rises with progress, tension that grows through a greedy turn, and moments that land.

## ADDED Requirements

### Requirement: Thrown dice
When motion is on, a roll SHALL show four dice thrown onto the bar top over the board, tumbling and bouncing for about one second before they settle showing the rolled faces. With reduced motion the settled dice SHALL show at once.

The dice SHALL look like solid rounded dice: lit from the bar light as they turn, with sunken pips, rolling in the direction they travel, and never showing the bar top through a die or passing through another die.

#### Scenario: Every viewer sees the throw
- **WHEN** the active player presses "Tilaa kalja" and motion is on
- **THEN** players and spectators see four dice tumble on the board and settle on the faces the server rolled

#### Scenario: Solid dice in flight
- **WHEN** the throw is paused at any moment
- **THEN** every die shows rounded edges and corners, its faces are shaded by how they face the light, and no part of the bar top shows through it

#### Scenario: Reduced motion
- **WHEN** motion is reduced and the dice are rolled
- **THEN** the settled dice and the options show without a throw

### Requirement: Dice join their options
Once the dice settle and motion is on, each die SHALL move from the board into the option pairs that use it, so viewers see which dice formed which pairs. The options SHALL accept a choice only after the dice have arrived.

#### Scenario: Dice fly into the options
- **WHEN** the dice 3, 4, 1 and 5 settle and the option "7 ja 6" is legal
- **THEN** the dice visibly travel into that option's pairs before it can be chosen

### Requirement: Suspense on risky rolls
When the chance that a roll passes the active player out is at least one in five, the last die SHALL keep tumbling about a second longer than the others for every viewer. The delay SHALL depend only on that chance, never on the actual result.

#### Scenario: Risky roll that succeeds
- **GIVEN** the active player has three pints out and the chance of passing out is 30 %
- **WHEN** they press "Vielä yhdet!" and the roll has a legal move
- **THEN** the last die still tumbles longer before it settles

#### Scenario: Safe opening roll
- **WHEN** a turn's first roll has no chance of passing out
- **THEN** all four dice settle together

### Requirement: Beer-filled pub columns
Each pub column holding the active player's pint SHALL show beer filled from the bottom up to that pint's round, topped with foam. When the pint moves up and motion is on, the beer SHALL rise with it and slosh briefly. When the pints leave the board, the beer SHALL drain.

#### Scenario: Beer rises with a hop
- **WHEN** a pint moves from round 2 to round 4 of Ruma and motion is on
- **THEN** Ruma's beer rises to round 4 with the pint and settles with a brief slosh

#### Scenario: Taxi drains the beer
- **WHEN** the active player takes a taxi
- **THEN** no column shows beer once the pints have become coasters

### Requirement: Last-call bell
The last round of every pub SHALL carry a brass bell mark. When a pint reaches a last round, the bell SHALL swing and shimmer once, unless motion is reduced.

#### Scenario: Reaching last call
- **WHEN** a pint reaches the last round of Ohranjyvä and motion is on
- **THEN** Ohranjyvä's bell swings and shimmers once

### Requirement: Regular-pub shutter
A regular pub SHALL show a closed shutter over its rounds in the owner's colour, with the owner's coaster pinned to the pub sign. When a pub becomes a regular and motion is on, the shutter SHALL roll down.

#### Scenario: A pub is claimed
- **WHEN** a player's taxi makes Telakka their regular pub
- **THEN** a shutter in that player's colour rolls down over Telakka and their coaster is pinned to its sign

### Requirement: Glowing pub signs
A pub sign SHALL glow while the active player's pint is in that pub, and stop glowing when the pint leaves.

#### Scenario: Sign lights with a pint
- **WHEN** the active player places a pint in Plevna
- **THEN** Plevna's sign glows until that pint is banked or spilled

### Requirement: Tipsiness within a turn
From the active player's third roll in a turn, every viewer SHALL see the table grow tipsier with each further roll: a gentle sway of the board and a tighter vignette, up to a fixed maximum. Tipsiness SHALL reset when the turn ends. With reduced motion there SHALL be no sway.

#### Scenario: First two rolls
- **WHEN** the active player makes their first or second roll of the turn
- **THEN** the board does not sway

#### Scenario: Fourth roll is tipsier than the second
- **WHEN** the active player rolls a fourth time in one turn
- **THEN** the sway and vignette are subtle during the third roll's result and stronger with each further roll

#### Scenario: New turn is sober
- **WHEN** the next player's turn begins
- **THEN** the board shows no sway and no tipsiness vignette

### Requirement: Passing-out blackout
After the pints have spilled, passing out SHALL tilt the table, double and blur the image, and fade to black behind the "Sammuit!" moment, then blink back to the board. The whole effect SHALL end within three seconds. With reduced motion the "Sammuit!" moment SHALL show without these effects.

#### Scenario: Pass-out sequence
- **WHEN** a roll has no legal move and motion is on
- **THEN** every viewer sees the pints spill, the table tilt, blur and fade to black under "Sammuit!", and the board return

### Requirement: Taxi payoff
On a taxi with motion on, each pint SHALL flip into the player's coaster one after another while a taxi-light sweep passes across the board.

#### Scenario: Three pints flip
- **WHEN** the active player takes a taxi with three pints out and motion is on
- **THEN** the three pints flip into coasters one after another under a taxi-light sweep

### Requirement: Claim payoff
When a pub becomes a regular and motion is on, the other players' coasters in that pub SHALL fly off the board, spinning, before the shutter closes.

#### Scenario: Rivals' coasters fly off
- **WHEN** a player claims Vastavirta where two rivals had coasters and motion is on
- **THEN** both rival coasters spin off the board before Vastavirta's shutter rolls down

### Requirement: Crowning payoff
When a player is crowned Kapakkakuningas and motion is on, a spotlight SHALL fall on that player's panel and a burst of bottle caps SHALL fly across the table.

#### Scenario: Crowning
- **WHEN** a player claims their third regular pub and motion is on
- **THEN** every viewer sees the spotlight on the winner's panel and the bottle-cap burst

### Requirement: Turn handoff
At the start of a turn, the new active player's coaster SHALL slide into the turn panel when motion is on. On the device of the player whose turn it is, the page title and favicon SHALL show that it is their turn while the tab is not visible, and SHALL return to normal once it is.

#### Scenario: Turn arrives while the tab is hidden
- **WHEN** a player's turn begins while their browser tab is in the background
- **THEN** the tab title and favicon mark the turn until the player returns to the tab

### Requirement: Display lettering
Pub signs, headings and outcome titles SHALL use a self-hosted display typeface that renders the Finnish letters ä, ö and å. The page SHALL render readable fallback text while the typeface loads.

#### Scenario: Offline font server
- **WHEN** the page is served with no access to the internet
- **THEN** the display typeface still loads from the game's own server

### Requirement: Chalkboard log
The "Illan kulku" log SHALL be presented as a chalkboard with chalk-style lettering, and its text SHALL meet WCAG AA contrast.

#### Scenario: Log readability
- **WHEN** the log shows entries
- **THEN** the entry text meets WCAG AA contrast against the chalkboard

### Requirement: Beer-mat options
Option buttons SHALL look like beer mats that lift and tilt slightly when pointed at or focused, and a glowing guide line SHALL connect the pointed or focused option to the pubs it would advance.

#### Scenario: Pointing at an option
- **WHEN** the active player points at the option "7 ja 6"
- **THEN** the option lifts and guide lines lead from it to Plevna and Telakka

### Requirement: Pub names break between words
Pub names in option buttons and on pub signs SHALL wrap only between words, or at hyphenation points the strings module marks, never at arbitrary characters.

#### Scenario: Long pub name in an option
- **WHEN** an option for pub 4 is shown on a 1024 px wide window
- **THEN** "Salhojankadun Pub" wraps, if at all, between "Salhojankadun" and "Pub"

### Requirement: Phone board stays visible with options open
On portrait phones, opening the options SHALL NOT hide any part of the board behind the turn panel. The board SHALL shrink, or the page SHALL let it scroll into view, so every round and coaster can be seen while choosing.

#### Scenario: Choosing on a phone
- **WHEN** the active player on a 375×812 phone has six options open
- **THEN** the bottom rounds of every pub are visible above the turn panel or reachable by scrolling

### Requirement: Desktop board fills the window
On desktop windows the board and turn controls SHALL use the window height so that no more than 32 px of empty space remains below the turn controls.

#### Scenario: Laptop window
- **WHEN** the match is shown at 1280×800
- **THEN** at most 32 px of empty space lies below the turn controls and the page does not scroll
