# viela/game-rules Specification Delta

## MODIFIED Requirements

### Requirement: Turn structure
On their turn the active seat SHALL first roll, which needs no decision from the player. After a successful move they SHALL choose either Vielä yhdet (roll again) or Taksi (bank and end the turn). Banking before the first roll of the turn SHALL be rejected. Only the active seat SHALL roll, choose or bank; any other seat's game command SHALL be rejected.

#### Scenario: Taxi without rolling
- **WHEN** the active seat chooses Taksi before rolling this turn
- **THEN** the command is rejected

#### Scenario: Wrong seat acts
- **WHEN** a non-active seat sends a roll
- **THEN** the command is rejected and the state is unchanged
