## ADDED Requirements

### Requirement: Consistent invite controls
Both games SHALL use the same invite copy behavior in the room header and lobby, with styling from the active game theme. Successful copying SHALL temporarily highlight the control that copied the link and give textual confirmation. When clipboard access fails, the player SHALL receive the invite URL for manual copying.

#### Scenario: Copy an invite
- **WHEN** a player activates a copy control and clipboard writing succeeds
- **THEN** the current absolute room URL is copied and the activated control shows the theme's active styling until feedback expires

#### Scenario: Clipboard is unavailable
- **WHEN** writing the invite URL to the clipboard fails
- **THEN** the URL is provided for manual copying and the control shows no success state

### Requirement: Consistent game header geometry
Both games SHALL use the Vielä yhdet header height for equivalent views when the controls fit in one row. On narrow screens the controls SHALL wrap and remain usable.

#### Scenario: Compare room headers
- **WHEN** both games are open at a viewport where their room header controls fit on one row
- **THEN** their headers have the same height
