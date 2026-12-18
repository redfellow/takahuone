## ADDED Requirements

### Requirement: The player in turn is called
When the match starts to wait for a player in any game, their whole window SHALL flash softly in the game's accent colour and a short sound SHALL play, once the previous player's turn has been played out on their screen. If the player then shows no sign of life for 12 seconds, the flash and the sound SHALL come again, and after that every 15 seconds, at most four times in a turn. Moving the pointer, a touch, scrolling or a key SHALL start the wait over. Other people SHALL NOT see or hear the call. The flash SHALL NOT take clicks. With reduced motion only the edge of the window SHALL light up, without pulsing. The sound SHALL follow the game's volume setting.

#### Scenario: The turn begins
- **WHEN** the turn passes to a player
- **THEN** their window flashes and they hear the sound, and nobody else's window flashes

#### Scenario: Staring at the screen
- **WHEN** the player in turn does not touch anything for 12 seconds
- **THEN** the window flashes and the sound plays again

#### Scenario: Thinking with a hand on the mouse
- **WHEN** the player in turn keeps moving the pointer
- **THEN** they are not called again

#### Scenario: Several choices in one turn
- **WHEN** a player has to make another choice in the same turn
- **THEN** the turn's opening call is not repeated
