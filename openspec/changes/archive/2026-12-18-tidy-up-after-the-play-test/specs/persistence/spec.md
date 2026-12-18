## MODIFIED Requirements

### Requirement: Duplicate and stale commands
A repeated command ID from the same person SHALL be acknowledged without being applied again. A command carrying a stale room revision SHALL be rejected with the current state sent back, except those that mean the same whatever else changed: leaving, closing the lobby, choices that concern only the sender, such as their own ready mark or look, and the host's ending the match, returning to the lobby and removing a named person. Each game SHALL name which of its lobby choices are of that kind.

#### Scenario: Double-click roll
- **WHEN** the same roll command arrives twice
- **THEN** the dice are rolled once

#### Scenario: Stale choice
- **WHEN** a choice is sent for a revision that is no longer current
- **THEN** it is rejected and the sender receives the current state

#### Scenario: The table goes on during the host's question
- **WHEN** the host is asked whether to return to the lobby, others play or arrive meanwhile, and the host then confirms
- **THEN** everyone returns to the lobby

#### Scenario: Two players ready at once
- **WHEN** a player taps "Olen valmis" from a state another player's ready has just changed
- **THEN** the ready is applied and the countdown starts

#### Scenario: Two players change their looks at once
- **WHEN** a Vielä yhdet player picks a drink from a state another player's drink choice has just changed
- **THEN** both drinks are kept
