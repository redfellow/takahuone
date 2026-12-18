# visual-presentation Specification

## Purpose

Defines what players see and touch: a Finnish-language Tampere pub-crawl table with dice, pints and beer coasters that works on desktop and phone browsers, with build-up and payoff in every turn.

## Requirements

### Requirement: Finnish interface
All player-facing text SHALL be Finnish, including buttons, notices, server errors, rules help and the page title "Vielä yhdet". Copy SHALL live in one strings module so it can be revised without touching logic.

#### Scenario: Server error shown in Finnish
- **WHEN** a non-active player's command is rejected
- **THEN** the message shown is in Finnish

### Requirement: Pub-crawl board
The board SHALL show eleven pubs, numbered 2–12, side by side, each with as many rounds as its height and labelled with its name from a fixed list of legendary Tampere pubs. The artwork SHALL be original and SHALL NOT imitate the board, names or graphics of any published dice game, or any pub's logo.

#### Scenario: Board renders heights and names
- **WHEN** the match view opens
- **THEN** pub 7 shows 13 rounds, pubs 2 and 12 show 3 rounds each, and every pub shows its Tampere pub name

### Requirement: Coasters, pints and regular pubs
Each player's coaster SHALL be drawn on its round as a beer coaster in that player's colour, carrying their Herrasmiespokeri gentleman. Pints in hand SHALL be drawn distinctly from coasters. A regular pub SHALL show its owner's coaster, colour and name, and be clearly closed.

#### Scenario: Several coasters in one pub
- **WHEN** three players have coasters in pub 7
- **THEN** all three are visible and distinguishable by colour and gentleman

### Requirement: Turn controls
The active player SHALL see the roll's three pairings with their dice pairs, sums and pub names, and "Vielä yhdet!" and "Taksi!" after a move that does not win. The pairing choices SHALL replace the separate dice row. Pointing at or focusing a pairing SHALL preview its landing cells. Touch SHALL preview before a separate confirmation. Waiting viewers SHALL see the active player's name and the same dice and options without controls.

#### Scenario: Another player's turn
- **WHEN** another player is choosing a pairing
- **THEN** the viewer sees "Vuorossa: <nimi>" and the same dice and options without controls

#### Scenario: Option shows its dice pairs
- **WHEN** the dice 3, 4, 1 and 5 are rolled and pairing 3+4 with 1+5 is legal
- **THEN** its option shows the dice 3 and 4 with "7 Plevna" and the dice 1 and 5 with "6 Telakka"
- **AND** no separate row of four dice is shown beside the options

#### Scenario: Option preview
- **WHEN** the active player focuses the option "6 ja 8"
- **THEN** the landing cells in pubs 6 and 8 are highlighted and the confirmed pints stay in place

#### Scenario: Touch preview and confirmation
- **WHEN** the active player taps a legal option
- **THEN** its landing cells are highlighted and the move awaits a separate confirmation
- **AND** tapping a different option switches the preview

#### Scenario: Preview a double
- **WHEN** the active player previews a pairing that advances one pint twice
- **THEN** the intermediate and final landing cells are both highlighted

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

### Requirement: Turn outcome feedback
Passing out SHALL show a clear "Sammuit!" moment with the server's flavour line and the dice that caused it. A taxi SHALL show a short "Taksi!" moment, and a new regular pub a celebration naming the pub. The end of the match SHALL announce the Kapakkakuningas and offer the host rematch and return-to-lobby.

#### Scenario: Passing-out feedback
- **WHEN** a roll has no legal move
- **THEN** every person sees "Sammuit!", the same flavour line, and the dice

### Requirement: Host controls during a match
The host SHALL see, for the active seat when allowed, "Ohita vuoro"; for offline seats, removal; and always "Lopeta peli". Each destructive action SHALL ask for confirmation.

#### Scenario: Skip appears after idling
- **WHEN** the active player has been idle for more than 60 seconds
- **THEN** the host sees "Ohita vuoro" for that seat

### Requirement: Responsive layout
The table SHALL be usable on desktop and portrait phone screens from 360 px wide without horizontal page scrolling. On phones, the turn controls SHALL stay reachable without scrolling past the board. A phone held sideways SHALL show the turn controls beside the board, with the whole board on screen. The table SHALL use the full window width, and the board's rounds SHALL grow with the window height, within limits, so that on desktop the board and the turn controls fill the window without page scrolling. On screens larger than about 2000×1100 px everything on the table SHALL grow with the window, up to 1.4 times.

#### Scenario: Phone portrait
- **WHEN** the match is shown at 375×812
- **THEN** the whole board, the dice and the active controls are usable without horizontal scrolling

#### Scenario: Phone sideways
- **WHEN** the match is shown on an 844×390 touch screen
- **THEN** the whole board is on screen and the turn controls stand beside it

#### Scenario: Tall desktop window
- **WHEN** the match is shown in a 1480×1100 window
- **THEN** the rounds are taller than at 1280×800 and the board and turn controls still fit without page scrolling

#### Scenario: Big screen
- **WHEN** the match is shown in a 2800×1400 window
- **THEN** the signs, pairings, texts and side panel are 1.4 times as large, and the board and turn controls still fit without page scrolling

### Requirement: Reduced motion
Dice and celebration animations SHALL be shortened or skipped when the system prefers reduced motion or the player turns on "Vähennä animaatioita".

#### Scenario: Reduced motion preference
- **WHEN** the browser prefers reduced motion
- **THEN** rolls show their result without a tumbling animation

### Requirement: Invite, lobby and rules help
The Vielä yhdet invite page SHALL use the painted pub artwork and let a person enter a name to join that room. The lobby SHALL show seats, readiness, the invite link with a copy button, and host controls. A rules help ("Miten pelataan?") SHALL explain the game in a few short Finnish steps on the invite page, in the lobby and at the table.

#### Scenario: Copy invite link
- **WHEN** a person presses the copy button in the lobby
- **THEN** the room's `/r/<code>` link is on the clipboard

### Requirement: Confirmed move feedback

The table SHALL show confirmed advances to players and spectators with one hop and a brief tile flash per landed round when motion is enabled. The pint SHALL use a larger glass silhouette offset from the coaster center. The table SHALL identify the player and the rounds advanced per pub in a persistent Finnish result beside the turn controls.

#### Scenario: Two advances at the same pub
- **WHEN** a pairing advances one pint by two rounds
- **THEN** the intermediate round and then the destination flash as the pint lands on each, the destination is marked until the next game action, and the result names the pub and shows +2

#### Scenario: Reduced motion or refreshed table
- **WHEN** motion is reduced or a viewer opens an already settled table
- **THEN** the table shows the current position and available result immediately

#### Scenario: Result survives a new roll
- **WHEN** the current player rolls again and has a legal choice
- **THEN** the last result stays visible until a new move or turn outcome replaces it

### Requirement: Passing-out spill

When a roll has no legal move and motion is enabled, the passing player's pints SHALL visibly fail instead of advancing: each wobbles, tips over and slides down its lane to the player's coaster, or off the bottom of the board where there is none, leaving a brief beer puddle. The dice that caused it SHALL stay in view, and the "Sammuit!" moment SHALL follow once the pints have fallen. With reduced motion, the pints SHALL disappear at once and the "Sammuit!" moment SHALL show immediately.

#### Scenario: Pints spill back down
- **WHEN** a player with pints in three pubs rolls with no legal move
- **THEN** every viewer sees the three pints tip over and slide back down their lanes with the deciding dice in view, and then "Sammuit!"

#### Scenario: Reduced motion
- **WHEN** motion is reduced and a roll has no legal move
- **THEN** the pints are gone at once and "Sammuit!" shows immediately

### Requirement: Thrown dice
When motion is on, a roll SHALL show four dice thrown onto the bar top over the board, tumbling and bouncing for about one second before they settle showing the rolled faces. With reduced motion the settled dice SHALL show at once.

The dice SHALL look like solid rounded dice: lit from the bar light as they turn, with sunken pips, rolling in the direction they travel, and never showing the bar top through a die or passing through another die.

#### Scenario: Every viewer sees the throw
- **WHEN** the active player's dice are rolled and motion is on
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
Each pub column holding the active player's pint SHALL show beer filled from the bottom up to that pint's round, topped with foam, or with a thin surface line for a spirit. When the pint moves up and motion is on, the beer SHALL rise with it and slosh briefly. When the pints leave the board, the beer SHALL drain.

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

### Requirement: Steady board between turns
The turn panel SHALL keep one height while rolling, choosing, deciding and waiting, so the board's size does not change between or within turns. Only a window resize or the end of the match SHALL resize the board.

#### Scenario: Board size through a turn
- **WHEN** a player rolls, sees four options, chooses one and is offered "Vielä yhdet!" and "Taksi!"
- **THEN** the board's height and its rounds' height stay the same throughout

#### Scenario: Other beer columns stay still
- **WHEN** a pint moves up one pub and its beer rises
- **THEN** no other pub's beer column changes height

### Requirement: Centred turn decisions
After a choice, "Vielä yhdet!" and "Taksi!" SHALL appear centred in the turn panel, side by side, so the pointer travels little from the chosen option.

#### Scenario: Buttons after a choice
- **WHEN** the active player chooses an option on desktop or phone
- **THEN** "Vielä yhdet!" and "Taksi!" show centred horizontally in the turn panel

### Requirement: Unplayable pairs recede
In an option where one dice pair cannot be used, that pair's dice and sum SHALL be clearly fainter than the playable pair, while staying readable. In place of its pub name the pair SHALL give a short Finnish reason: the pub is already someone's regular pub, the pint is already on the last round, or no free pint is left.

#### Scenario: Half-usable option
- **WHEN** an option uses 8 for Tavara-asema but its 5 cannot be played because all three pints are in other pubs
- **THEN** the 5 pair is visibly fainter than the Tavara-asema pair
- **AND** it reads "Ei vapaata tuoppia" instead of a pub name

### Requirement: Claimed lane without the owner's coaster
Once a pub is claimed, its lane SHALL show no coaster; the owner's coaster pinned to the sign, the shutter and the owner's name SHALL remain.

#### Scenario: Claim clears the lane
- **WHEN** a player claims Plevna
- **THEN** Plevna's lane shows no coaster and the player's coaster stays pinned to Plevna's sign

### Requirement: Owner label stays whole
The owner's name under a claimed pub SHALL NOT break in the middle of a word. A name too long for the column SHALL be shortened with an ellipsis, and its full form SHALL stay available to assistive technology and on hover.

#### Scenario: Long name under a narrow column
- **WHEN** "ClaudeTestiClaude" claims a pub
- **THEN** the label shows "Kantapaikka:" and the name on one line, shortened with an ellipsis if needed

### Requirement: Pass-out finishes before the next throw
On every viewer's screen, the next turn's dice throw SHALL start only after the previous turn's pass-out spill and pop-up have finished. The throw SHALL be delayed, not skipped. Until then the table SHALL stay with the player who passed out: it SHALL NOT show the next player's turn, play their turn sound or tell the result in the log before the dice have settled. A next player who sees no motion SHALL wait about as long as the others watch before their dice are thrown.

#### Scenario: Quick next roll after a pass-out
- **WHEN** a player passes out and the next player's dice are rolled before a viewer's animation is over
- **THEN** that viewer sees the spill finish before the next dice are thrown

#### Scenario: The turn changes after the blackout
- **WHEN** a player passes out and motion is on
- **THEN** the table shows their turn until the blackout ends, and only then the next player's

### Requirement: Smooth animation
With motion on, the dice throw, pint moves, beer, payoffs and the blackout SHALL run without visible stutter on a mid-range laptop and phone. Decorative idle loops SHALL pause while dice are thrown.

#### Scenario: Throw during a lively board
- **WHEN** a player throws while signs glow, beer stands in several lanes and the table sways
- **THEN** a performance trace shows no frame longer than 50 ms during the throw on a mid-range laptop

### Requirement: Invite link copies on click
In the lobby, clicking or activating the invite link SHALL copy it to the clipboard and show "Kopioitu!" for a moment. If the clipboard refuses, the link SHALL stay selectable for copying by hand.

#### Scenario: Copy from the lobby
- **WHEN** the host clicks the "Kutsulinkki" link in the lobby
- **THEN** the link is on the clipboard and the lobby shows "Kopioitu!"

### Requirement: Drink-coloured beer
The beer that fills a lane during a turn SHALL take the colour of the active player's chosen drink, with matching foam. The selected drink tile SHALL preview that fill in the lobby. The tile and the lane marker SHALL show the chosen drink in its corresponding glass shape.

#### Scenario: Cider turn
- **WHEN** a player who chose Siideri places a pint
- **THEN** the beer in that lane is cider-coloured and the marker is a stemmed cider glass

#### Scenario: Lobby drink preview
- **WHEN** a player selects Viski in the lobby
- **THEN** its tile shows the whisky fill and tumbler

### Requirement: Room settings change without a flash
The lobby and table controls SHALL retain their appearance while a background or room visibility change is pending. The current background SHALL stay visible until the alternate artwork is ready to display.

#### Scenario: Bat-Signal artwork loads slowly
- **WHEN** the host enables the Bat-Signal and its artwork has yet to decode
- **THEN** the current background stays visible and the Bat-Signal appears once the artwork is ready

#### Scenario: Room visibility change is pending
- **WHEN** the host changes whether the room is listed and the server response is pending
- **THEN** the other lobby controls keep their appearance

### Requirement: Phone pop-ups and touch targets
On phones, upright or sideways, the pass-out, taxi and regular-pub pop-ups SHALL cover the turn panel rather than the board. The lobby's ready button SHALL stay on screen while a phone scrolls the lobby. On touch screens, buttons SHALL be at least 44 px tall.

#### Scenario: Taxi seen on a phone
- **WHEN** another player takes a taxi while a phone player waits
- **THEN** the pop-up shows inside the turn panel and the board stays uncovered

#### Scenario: Long lobby on a small phone
- **WHEN** a seated player opens the lobby on a 360×640 phone
- **THEN** "Olen valmis" is visible without scrolling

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

### Requirement: Choice boxes keep a sensible width
On a wide screen each pairing box SHALL be at most about 12rem wide and the row of boxes SHALL be centred, so a box never stretches across the turn panel. On a phone the boxes SHALL share the panel's width. A pub's name SHALL stay inside its box; when the boxes do not fit side by side, the last one SHALL go to the next row.

#### Scenario: Wide desktop
- **WHEN** the turn panel is 900 pixels wide
- **THEN** the three boxes are centred and none is wider than 12rem

### Requirement: Unreachable lanes dim
Once the active player has all three pints in play, every lane without one of their pints, other than a claimed lane, SHALL be dimmed slightly, staying readable, for every viewer until the turn ends.

#### Scenario: Three pints in play
- **WHEN** the active player has pints in 5, 7 and 9
- **THEN** the other unclaimed lanes are slightly dimmed and lanes 5, 7 and 9 are not

### Requirement: Winner painting
A completed match with a winner SHALL show the winner's full character painting beside their name above the final board. A match with no winner SHALL show no winner painting. On a phone the end screen SHALL bring the celebration into view.

#### Scenario: Spectating a completed match
- **WHEN** a player or spectator views a completed match with a winner
- **THEN** the banner shows the winner's name and that player's character painting instead of their small coaster crop

### Requirement: The first roll is thrown for the player
The first dice of a turn SHALL be thrown without the player doing anything, about a second and a half after the table has turned to them. Until then the player SHALL see that it is their turn. If the roll does not reach the server, it SHALL be tried again while the turn lasts.

#### Scenario: A turn begins
- **WHEN** a player's turn begins and the previous turn's animations are over
- **THEN** their dice are thrown and the pairings are offered, without a click

#### Scenario: The player is away
- **WHEN** the active player has no connection
- **THEN** no dice are thrown, and the host can skip the turn

### Requirement: Teaching Vielä yhdet
The lobby SHALL show the quick rules, and the game SHALL offer the tutorial, as `game-hosting` defines them. The lessons SHALL cover the goal, pairing the dice, choosing between another roll and a taxi, the three pints, the last round, coasters, passing out, regular pubs and what the chosen mode changes. A lesson SHALL NOT cover the options or the turn buttons.

#### Scenario: The first choice
- **WHEN** a player with the tutorial on is offered pairings for the first time in a match
- **THEN** a lesson explains how the pairs move the pints, and it goes away when they have chosen

#### Scenario: On a phone
- **WHEN** a lesson is shown on a phone
- **THEN** the pairings and the turn buttons can be used without dismissing it
