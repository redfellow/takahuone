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
An account holder SHALL be able to save a default player name and use one visible portrait grid to choose a shared built-in character, their uploaded coaster, or automatic assignment. The same saved look SHALL apply across games and devices. Saving a custom coaster SHALL make it the default look, and removing the coaster while it is the default SHALL leave the look to the table. Saving SHALL be offered only while the name or look differs from what is saved, and a saved change SHALL be confirmed with a short message that is visible wherever the page is scrolled.

#### Scenario: Preferences on a second device
- **WHEN** the signed-in player creates or joins a new table on another device
- **THEN** their name is prefilled and the game applies their saved look where available

#### Scenario: One chooser across games
- **WHEN** a signed-in player opens the profile and selects a built-in character
- **THEN** a single expanded grid shows the choices, and the saved character is used when assigning their initial look in each game

#### Scenario: A new coaster is the default
- **WHEN** a signed-in player saves a custom coaster
- **THEN** it becomes their default look without another choice, and the tables they join next show it

#### Scenario: Saving the defaults
- **WHEN** a signed-in player changes the default name and saves it
- **THEN** a message confirms it on the visible part of the page, and the save button is muted and cannot be pressed until something changes again

### Requirement: Custom coaster
A signed-in player SHALL be able to upload, preview, replace and remove one custom coaster usable across all hosted games. Before saving, the player SHALL be able to move and zoom the chosen picture inside a round coaster, by pointer, touch, the keyboard and a zoom slider, and the picture SHALL always cover the whole coaster. The browser SHALL accept a JPEG, PNG or WebP picture under 20,000,000 bytes whose sides are each longer than 256 pixels, and SHALL upload the square the coaster shows together with the whole picture, scaled down, and its placement. The player SHALL be able to reopen the saved coaster's picture where it was left and place it again without choosing the file again. Takahuone SHALL give the whole picture only to its owner, with metadata removed, and SHALL delete it when the coaster is replaced or removed. A coaster whose whole picture is not kept SHALL still work, and the profile SHALL tell the player to choose the picture again to change its placement. Uploads SHALL be single-frame JPEG, PNG or WebP under 512,000 bytes, with each side between 257 and 4096 pixels inclusive. Takahuone SHALL serve a 256 × 256 WebP with metadata removed.

#### Scenario: Place the picture
- **WHEN** the player chooses a picture, drags it and zooms in before saving
- **THEN** the saved coaster shows the part of the picture that was in the circle

#### Scenario: Place the saved picture again
- **WHEN** the player reopens the crop of a saved coaster, zooms out and saves
- **THEN** the editor starts from the saved placement, and the coaster shows the new one

#### Scenario: Someone else asks for the whole picture
- **WHEN** anyone but the signed-in owner requests the whole picture behind a coaster
- **THEN** Takahuone does not return it

#### Scenario: Replace valid art
- **WHEN** the player uploads and confirms a valid image
- **THEN** it becomes the reusable custom coaster for their profile and is available for future selections

#### Scenario: Invalid upload
- **WHEN** the player uploads an unsupported or unreadable image, an image 256 pixels or smaller on either side, or an image that reaches or exceeds 512,000 bytes
- **THEN** the app explains the failure and keeps the previous coaster

### Requirement: Own coaster at the table
In each hosted game's lobby, a seated, signed-in player who has a custom coaster SHALL find it first among the characters they can pick, and picking it SHALL show it as their look again after they had picked another character.

#### Scenario: Back to the own coaster
- **WHEN** a seated player with a custom coaster picks a built-in character and then the own coaster
- **THEN** their look at the table is their custom coaster again

### Requirement: Sign out and account deletion
Takahuone SHALL allow players to sign out and delete their account. Deletion SHALL revoke account sessions and remove the profile, its private history and its custom artwork.

#### Scenario: Deleted account signs in later
- **WHEN** a player deletes their account and later signs in with the same Google account
- **THEN** Takahuone opens a fresh profile with empty private history

### Requirement: Profile from the lobby
Every lobby's header SHALL link to the profile. A profile opened from a lobby SHALL offer a way back to that table and say that the seat is kept and that the player has to mark themselves ready again. Returning SHALL give back the same seat and host role, and a coaster saved during the visit SHALL be available at the table.

#### Scenario: New coaster during the wait
- **WHEN** a signed-in player opens the profile from a lobby, saves a custom coaster and returns
- **THEN** they have the same seat and can pick the new coaster there

### Requirement: Order of the profile page
A signed-in player's profile SHALL show the name, the character and the own coaster before the game history, and the account's own actions last. Signing out SHALL look less prominent than the actions that save the profile.

#### Scenario: Opening the profile
- **WHEN** a signed-in player opens the profile
- **THEN** the name and the character come first and the history after them
