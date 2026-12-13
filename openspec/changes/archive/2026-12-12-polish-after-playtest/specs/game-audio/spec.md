# Spec Delta

## ADDED Requirements

### Requirement: Bar sounds between moments
While a match is shown and sound is on, the table SHALL occasionally play one short, quiet bar sound picked from glasses clinking, a can opening and beer being poured, instead of a murmur of voices. The room SHALL be quiet between sounds, which SHALL be at least 30 seconds apart and SHALL duck during outcome moments. This supersedes the murmur in "Pub ambience" of `add-game-feel`.

#### Scenario: Occasional bar sound
- **WHEN** a table has been open for a few minutes with sound on
- **THEN** the viewer has heard a few separate bar sounds of different kinds and no murmur of voices

#### Scenario: Ducking for an outcome
- **WHEN** the "Sammuit!" moment shows while a bar sound plays
- **THEN** the bar sound is quieter until the moment ends
