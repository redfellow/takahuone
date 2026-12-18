## ADDED Requirements

### Requirement: Spectators in sight
During a match in any game and on its final board, everyone SHALL see who is watching: "Katsomossa" with the number of connected people without a seat in the match, and each one's picture and name near the players. A spectator SHALL see themself marked "(sinä)". With nobody watching, nothing SHALL be shown.

#### Scenario: A spectator arrives
- **WHEN** Anneli opens the link of a running match
- **THEN** everyone sees "Katsomossa 1" with Anneli's picture and name

### Requirement: Short top bar on phones
On a phone, upright or sideways, the top bar of every lobby and match SHALL leave out the volume slider when the game also has a button for its sounds, and the note on whether the table is open. The volume SHALL then be in the rules dialog. A lost connection SHALL still be shown. On a screen 390 px wide the bar SHALL have at most two rows under the logos, also for the host of a running match.

#### Scenario: The host's bar during a match
- **WHEN** the host of a running match looks at the top bar on a phone 390 px wide
- **THEN** inviting, the rules and ending the match are in one row
