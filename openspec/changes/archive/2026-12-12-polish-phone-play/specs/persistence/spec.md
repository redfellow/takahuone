## MODIFIED Requirements

### Requirement: Duplicate and stale commands
A repeated command ID from the same person SHALL be acknowledged without being applied again. A command carrying a stale room revision SHALL be rejected with the current state sent back, except leaving, closing the lobby, and the sender's own ready, portrait and drink choices, which mean the same whatever else changed.

#### Scenario: Double-click roll
- **WHEN** the same roll command arrives twice
- **THEN** the dice are rolled once

#### Scenario: Stale choice
- **WHEN** a choice is sent for a revision that is no longer current
- **THEN** it is rejected and the sender receives the current state

#### Scenario: Two players ready at once
- **WHEN** a player taps "Olen valmis" from a state another player's ready has just changed
- **THEN** the ready is applied and the countdown starts
