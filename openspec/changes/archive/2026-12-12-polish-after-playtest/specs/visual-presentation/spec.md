# Spec Delta

## ADDED Requirements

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
In an option where one dice pair cannot be used, that pair's dice and sum SHALL be clearly fainter than the playable pair, while staying readable.

#### Scenario: Half-usable option
- **WHEN** an option uses 8 for Tavara-asema but its 5 cannot be played
- **THEN** the 5 pair is visibly fainter than the Tavara-asema pair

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
On every viewer's screen, the next turn's dice throw SHALL start only after the previous turn's pass-out spill and pop-up have finished. The throw SHALL be delayed, not skipped.

#### Scenario: Quick next roll after a pass-out
- **WHEN** a player passes out and the next player rolls at once
- **THEN** each viewer sees the spill finish before the next dice are thrown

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
The beer that fills a lane during a turn SHALL take the colour of the active player's chosen drink, with matching foam.

#### Scenario: Cider turn
- **WHEN** a player who chose Siideri places a pint
- **THEN** the beer in that lane is cider-coloured
