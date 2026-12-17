# player-accounts Specification

## Purpose

Give Takahuone players an optional profile they can use on different devices across all hosted games.

## Requirements

### Requirement: Optional Google sign-in
Takahuone SHALL support optional Google sign-in and identify returning accounts by the verified Google account identifier. It SHALL keep Google email addresses, names, photos and credentials out of stored profiles.

#### Scenario: Returning on another device
- **WHEN** a player signs in with the same Google account on another device
- **THEN** they receive the same Takahuone profile even if their Google email has changed

#### Scenario: Guest play
- **WHEN** a player chooses to continue without signing in
- **THEN** they can create, join and play in rooms as a guest

#### Scenario: Rejected credential
- **WHEN** the server cannot verify a sign-in credential for Takahuone
- **THEN** it refuses sign-in and creates no account session

### Requirement: Profile defaults
An account holder SHALL be able to save a default player name and use one visible portrait grid to choose a shared built-in character, their uploaded coaster, or automatic assignment. The same saved look SHALL apply across games and devices.

#### Scenario: Preferences on a second device
- **WHEN** the signed-in player creates or joins a new table on another device
- **THEN** their name is prefilled and the game applies their saved look where available

#### Scenario: One chooser across games
- **WHEN** a signed-in player opens the profile and selects a built-in character
- **THEN** a single expanded grid shows the choices, and the saved character is used when assigning their initial look in each game

### Requirement: Custom coaster
A signed-in player SHALL be able to upload, preview, replace and remove one custom coaster usable across all hosted games. Uploads SHALL be single-frame JPEG, PNG or WebP under 512,000 bytes, with each side between 257 and 4096 pixels inclusive. Takahuone SHALL serve a 256 × 256 WebP with metadata removed.

#### Scenario: Replace valid art
- **WHEN** the player uploads and confirms a valid image
- **THEN** it becomes the reusable custom coaster for their profile and is available for future selections

#### Scenario: Invalid upload
- **WHEN** the player uploads an unsupported or unreadable image, an image 256 pixels or smaller on either side, or an image that reaches or exceeds 512,000 bytes
- **THEN** the app explains the failure and keeps the previous coaster

### Requirement: Sign out and account deletion
Takahuone SHALL allow players to sign out and delete their account. Deletion SHALL revoke account sessions and remove the profile, its private history and its custom artwork.

#### Scenario: Deleted account signs in later
- **WHEN** a player deletes their account and later signs in with the same Google account
- **THEN** Takahuone opens a fresh profile with empty private history
