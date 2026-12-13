## MODIFIED Requirements

### Requirement: Host picks the game mode
A room SHALL have one game mode: *Perinteinen*, *Pikakierros* or *Varattu pöytä*. A new room SHALL start in *Perinteinen*. Only the host SHALL be able to change the mode, and only in the lobby while no match exists. Every member SHALL see the current mode in the lobby sidebar. Changing the mode SHALL clear every ready mark and stop a running countdown. A ready mark sent while the player still saw an earlier mode SHALL be refused. A saved room without a mode SHALL load as *Perinteinen*.

#### Scenario: Host changes the mode
- **WHEN** the host picks *Pikakierros* while two seated players are ready and the countdown runs
- **THEN** every member sees *Pikakierros*, nobody is ready and the countdown stops

#### Scenario: A lobby choice is pending
- **WHEN** the host picks a different mode or a player picks a different character or drink, and the server response is pending
- **THEN** the other lobby controls keep their appearance

#### Scenario: A ready for the old mode is refused
- **WHEN** a guest taps ready while seeing *Perinteinen*, and the host's change to *Varattu pöytä* reaches the server first
- **THEN** the guest's ready is refused and the guest stays not ready

#### Scenario: Others cannot change the mode
- **WHEN** a member who is not the host sends a mode change
- **THEN** the command is rejected

#### Scenario: No change during a night
- **WHEN** the host sends a mode change while a match exists
- **THEN** the command is rejected

### Requirement: The match keeps its mode
A match SHALL record the room's mode when it starts and play by it to the end. A rematch SHALL use the room's mode. During a match the mode SHALL be shown in the top bar and explained in the rules dialog, and the recap SHALL name it. A saved match without a mode SHALL play *Perinteinen*.

#### Scenario: Rematch keeps the mode
- **WHEN** a *Varattu pöytä* match ends and the host starts a rematch
- **THEN** the new match plays *Varattu pöytä*

### Requirement: Tukos blocks the taxi
In *Varattu pöytä*, a taxi SHALL be refused while any of the active player's pints is on a round that holds another non-removed player's coaster in the same pub. The player SHALL then roll again or pass out. The Taxi button SHALL be disabled and show why. A choice that wins the match by completing a third regular pub SHALL still win at once.

#### Scenario: Taxi refused
- **WHEN** in *Varattu pöytä* a player's pint is on round 4 of pub 6 where another player's coaster also stands on round 4, and the player takes a taxi
- **THEN** the taxi is rejected and the turn continues

#### Scenario: Moving off frees the taxi
- **WHEN** that player rolls again and moves the pint to round 5
- **THEN** a taxi is accepted

#### Scenario: Winning is never blocked
- **WHEN** in *Varattu pöytä* a player holding two regular pubs chooses an option that completes a third while another pint shares a round with a rival coaster
- **THEN** the player wins at once
