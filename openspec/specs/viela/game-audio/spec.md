# game-audio Specification

## Purpose

Gives the pub-crawl table its sound: effects for table events, occasional distant bar sounds, the player's own sound settings and phone vibration, without ever playing sound the player has not allowed.

## Requirements

### Requirement: Event sound effects
Every viewer with sound on SHALL hear a distinct effect for each table event: dice shaken in the hand and each die landing on the table on a roll, a glass clink each time a pint moves up a round, a pour on "Vielä yhdet!", a car horn on "Taksi!", passing out, a last-call bell and a cheer on claiming a regular pub, and a bigger fanfare on crowning the Kapakkakuningas.

#### Scenario: Spectator hears a taxi
- **WHEN** sound is on for a spectator and the active player takes a taxi
- **THEN** the spectator hears the taxi effect once

#### Scenario: A double hop clinks twice
- **WHEN** a pairing moves one pint up two rounds and motion is on
- **THEN** a clink plays as the pint lands on each round

### Requirement: Varied repeats
Effects that repeat within a moment, such as the four landing dice or successive clinks, SHALL vary in pitch or timing so that they do not sound identical.

#### Scenario: Four dice land
- **WHEN** four dice land
- **THEN** four landing sounds play at staggered times, not as one identical sound

### Requirement: Bar sounds between moments
While a match is shown and sound is on, the table SHALL occasionally play one short, quiet bar sound picked from glasses clinking, a can opening and beer being poured, instead of a murmur of voices. The room SHALL be quiet between sounds, which SHALL be at least 30 seconds apart and SHALL duck during outcome moments.

#### Scenario: Occasional bar sound
- **WHEN** a table has been open for a few minutes with sound on
- **THEN** the viewer has heard a few separate bar sounds of different kinds and no murmur of voices

#### Scenario: Ducking for an outcome
- **WHEN** the "Sammuit!" moment shows while a bar sound plays
- **THEN** the bar sound is quieter until the moment ends

### Requirement: Sound settings
The room header SHALL offer a sound on/off toggle. A volume slider from 0 to 100 SHALL be available in the invite and room headers and in the room's rules dialog. In a narrow window the lobby's header MAY leave the slider to the rules dialog. Mute and volume SHALL be remembered per browser across visits. Zero volume SHALL mute game sound.

#### Scenario: Muted player stays muted
- **WHEN** a player turns sound off and reloads the page
- **THEN** sound is still off and no effect or ambience plays

#### Scenario: Set volume from the header
- **WHEN** a player adjusts the volume slider from the invite or room header
- **THEN** the volume applies when the room plays sound and the selected level survives a reload

### Requirement: Sound starts only after a gesture
No sound SHALL play before the person has interacted with the page in that visit, and audio that the browser refuses to start SHALL fail silently, without errors visible to the player.

#### Scenario: A spectator opens a table mid-roll
- **WHEN** a person opens a running match and has not yet clicked or tapped anything
- **THEN** no sound plays until their first interaction

### Requirement: Phone vibration
On devices that support vibration and with sound on, the active player's device SHALL vibrate briefly when the dice land and with a longer pattern when that player passes out.

#### Scenario: Passing out on a phone
- **WHEN** the active player on an Android phone with sound on passes out
- **THEN** the phone vibrates with the pass-out pattern

### Requirement: Sound follows motion
When motion is reduced, effects SHALL play at the moment the result is shown, not at the moments of animations that do not run.

#### Scenario: Reduced motion double
- **WHEN** motion is reduced and a pairing moves a pint up two rounds
- **THEN** one clink plays when the result is shown

### Requirement: Countdown and start sounds
While the lobby counts down to a game, every viewer with sound on SHALL hear a knock on each remaining second, and a start sound when the game begins after the countdown. A cancelled countdown SHALL stop the knocks and SHALL NOT play the start sound.

#### Scenario: Everyone is ready
- **WHEN** all seated players are ready and the five-second countdown runs to the end
- **THEN** a viewer with sound on hears a knock each second, then the start sound as the game begins

#### Scenario: Countdown cancelled
- **WHEN** a player un-readies during the countdown
- **THEN** the knocks stop and no start sound plays

### Requirement: Matched effect levels
Recorded effect takes SHALL be played normalized by their peak level, so that takes from different sources sound equally loud. A quiet take SHALL be raised at most fourfold. The taxi, heard after most turns, SHALL play at half that level. Distant bar sounds SHALL keep their mastered level.

#### Scenario: A quiet take
- **WHEN** an effect take peaks at half the shared level
- **THEN** it plays at twice its file's level

#### Scenario: A bar sound
- **WHEN** a distant bar sound plays
- **THEN** it plays at its file's level, quieter than the effects
