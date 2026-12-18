## MODIFIED Requirements

### Requirement: Sound settings
The room header SHALL offer a sound on/off toggle. A volume slider from 0 to 100 SHALL be available in the invite and room headers and in the room's rules dialog. In a narrow window the lobby's header MAY leave the slider to the rules dialog. Mute and volume SHALL be remembered per browser across visits. Zero volume SHALL mute game sound.

#### Scenario: Muted player stays muted
- **WHEN** a player turns sound off and reloads the page
- **THEN** sound is still off and no effect or ambience plays

#### Scenario: Set volume from the header
- **WHEN** a player adjusts the volume slider from the invite or room header
- **THEN** the volume applies when the room plays sound and the selected level survives a reload
