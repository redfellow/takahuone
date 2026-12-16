# landing-background-variants Specification

## Purpose

Provides a rare Bat-Signal variation of the pub hero image and a room-wide host control for deliberately showing that variation.

## Requirements

### Requirement: Bat-Signal background artwork
The system SHALL provide a distinct alternate version of the regular hero background with a Bat-Signal visible in the sky through the second window from the right, while leaving the regular background available unchanged.

#### Scenario: Alternate artwork selection
- **WHEN** the Bat-Signal background is selected
- **THEN** the alternate artwork is shown with the signal visible through the second window from the right

### Requirement: Rare invite-page variation
The Vielä yhdet invite page SHALL show the regular background by default and select the Bat-Signal background on approximately one percent of fresh invite-page loads. The selection SHALL remain stable for the lifetime of that page load.

#### Scenario: Regular background is the usual result
- **WHEN** a fresh Vielä yhdet invite-page load does not receive the rare selection
- **THEN** the regular background is shown until the page is reloaded

#### Scenario: Rare background is selected
- **WHEN** a fresh Vielä yhdet invite-page load receives the rare selection
- **THEN** the Bat-Signal background is shown until the page is reloaded

### Requirement: Host-controlled room background
The system SHALL let only the room host switch the Bat-Signal background on or off for all members while the room is in the lobby or a game. Non-host members SHALL have no user-facing control or way to suggest or request a background change, and the server SHALL reject direct change actions from non-host members.

#### Scenario: Host enables the alternate background
- **WHEN** the host enables the Bat-Signal background
- **THEN** all connected room members see the alternate background after the room state updates

#### Scenario: Host restores the regular background
- **WHEN** the host disables the Bat-Signal background
- **THEN** all connected room members see the regular background after the room state updates

#### Scenario: Non-host attempts to change the background
- **WHEN** a non-host member requests a background change
- **THEN** the server rejects the request and leaves the room background unchanged

#### Scenario: Non-host views room controls
- **WHEN** a non-host member views the lobby or game controls
- **THEN** no background control or suggestion/request affordance is available

#### Scenario: New room starts with regular background
- **WHEN** a room is created
- **THEN** its shared background setting is regular
