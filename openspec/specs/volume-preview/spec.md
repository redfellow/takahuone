# volume-preview Specification

## Purpose

TBD - created by archiving change preview-volume-slider. Update Purpose after archive.

## Requirements

### Requirement: Preview game volume from the slider

Vielä yhdet and Roachlike SHALL play a short game sound at the selected volume when the player commits a change using an invite or room volume slider. Previews SHALL respect mute and zero volume.

#### Scenario: Adjust volume with the pointer or keyboard
- **WHEN** a player finishes dragging the slider or changes it with the keyboard
- **THEN** the game plays a brief sample at the new level

#### Scenario: Adjust to zero or while muted
- **WHEN** the player selects zero volume or changes the volume while game sounds are muted
- **THEN** the slider previews remain silent
