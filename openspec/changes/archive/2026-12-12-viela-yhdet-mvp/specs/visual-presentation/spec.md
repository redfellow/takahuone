# Spec Delta

## Purpose

Defines what players see and touch: a Finnish-language Tampere pub-crawl table with dice, pints and beer coasters that works on desktop and phone browsers.

## ADDED Requirements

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
The active player SHALL see "Tilaa kalja" to roll, then each legal option as a button that shows the two dice pairs it uses, each pair with its sum and pub name; the four dice SHALL NOT be shown as a separate row once the options appear, and after a move "Vielä yhdet!" and "Taksi!". Pointing at or focusing an option SHALL preview where the pints would move. Others SHALL see whose turn it is ("Vuorossa: <nimi>") and the same dice and options without controls.

#### Scenario: Option shows its dice pairs
- **WHEN** the dice 3, 4, 1 and 5 are rolled and pairing 3+4 with 1+5 is legal
- **THEN** its option shows the dice 3 and 4 with "7 Plevna" and the dice 1 and 5 with "6 Telakka"
- **AND** no separate row of four dice is shown beside the options

#### Scenario: Option preview
- **WHEN** the active player focuses the option "6 ja 8"
- **THEN** the pint positions it would produce are highlighted in pubs 6 and 8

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
The table SHALL be usable on desktop and portrait phone screens from 360 px wide without horizontal page scrolling. On phones, the turn controls SHALL stay reachable without scrolling past the board. The table SHALL use the full window width, and the board's rounds SHALL grow with the window height, within limits, so that on desktop the board and the turn controls fill the window without page scrolling.

#### Scenario: Phone portrait
- **WHEN** the match is shown at 375×812
- **THEN** the whole board, the dice and the active controls are usable without horizontal scrolling

#### Scenario: Tall desktop window
- **WHEN** the match is shown in a 1480×1100 window
- **THEN** the rounds are taller than at 1280×800 and the board and turn controls still fit without page scrolling

### Requirement: Reduced motion
Dice and celebration animations SHALL be shortened or skipped when the system prefers reduced motion or the player turns on "Vähennä animaatioita".

#### Scenario: Reduced motion preference
- **WHEN** the browser prefers reduced motion
- **THEN** rolls show their result without a tumbling animation

### Requirement: Landing, lobby and rules help
The landing page SHALL let a person enter a name, create a room and join rooms from the open-room list. The lobby SHALL show seats, readiness, the invite link with a copy button, and host controls. A rules help ("Miten pelataan?") SHALL explain the game in a few short Finnish steps from any screen.

#### Scenario: Copy invite link
- **WHEN** a person presses the copy button in the lobby
- **THEN** the room's `/r/<code>` link is on the clipboard
