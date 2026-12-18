## ADDED Requirements

### Requirement: Landing page fits the screen
On a laptop the landing page SHALL show the games in one row and the whole form for a new room without scrolling. On big screens the page SHALL grow like the games' tables, up to 1.4 times.

#### Scenario: Laptop
- **WHEN** a person opens the landing page in a window of 1440 × 800 pixels
- **THEN** every game is in the same row and the button that creates the room is in sight

### Requirement: Signed-in player on the landing page
The landing header's link to the profile SHALL show a signed-in player's default name, and their default character or own coaster when they have chosen one.

#### Scenario: Own coaster in the header
- **WHEN** a signed-in player whose default look is their own coaster opens the landing page
- **THEN** the link to the profile shows that coaster and their name
