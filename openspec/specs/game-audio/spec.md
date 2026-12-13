# game-audio Specification

## Purpose

Gives the pub-crawl table its sound: effects for table events, occasional distant bar sounds, the player's own sound settings and phone vibration, without ever playing sound the player has not allowed.

## Requirements

### Requirement: Event sound effects
Every viewer with sound on SHALL hear a distinct effect for each table event: dice rattling and landing on a roll, a glass clink each time a pint moves up a round, a pour on "Vielä yhdet!", a car horn on "Taksi!", breaking glass on passing out, a last-call bell and a cheer on claiming a regular pub, and a bigger fanfare on crowning the Kapakkakuningas.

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
The header SHALL offer a sound on/off toggle, and a volume control SHALL be offered wherever "Vähennä animaatioita" is. Both SHALL be remembered per browser across visits.

#### Scenario: Muted player stays muted
- **WHEN** a player turns sound off and reloads the page
- **THEN** sound is still off and no effect or ambience plays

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
