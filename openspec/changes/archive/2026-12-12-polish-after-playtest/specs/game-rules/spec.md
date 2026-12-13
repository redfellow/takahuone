# Spec Delta

## ADDED Requirements

### Requirement: Winning on the third regular pub
When a seat's chosen option leaves it holding, or certain to claim on a taxi, three regular pubs, the match SHALL end at once with that seat as the Kapakkakuningas, without a taxi. The seat's pints SHALL be banked as a taxi would bank them, so the pubs it completed become its regular pubs. This supersedes the "Winning" requirement of `viela-yhdet-mvp`; a taxi that completes a third pub still wins.

#### Scenario: Third pub completed by a choice
- **WHEN** a seat holding two regular pubs chooses an option that moves a pint onto the last round of a third pub
- **THEN** the match ends with that seat as the winner, without "Vielä yhdet!" or "Taksi!" being offered
- **AND** the third pub is that seat's regular pub and other seats' coasters in it are removed

#### Scenario: Two pubs completed in one turn
- **WHEN** a seat holding one regular pub has pints on the last rounds of two pubs after a choice
- **THEN** the match ends with that seat as the winner holding three regular pubs

#### Scenario: Completing a pub without a third
- **WHEN** a seat holding one regular pub moves a pint onto a pub's last round
- **THEN** the turn continues and the pub is claimed only on a taxi

#### Scenario: Turn log of an instant win
- **WHEN** a match ends this way
- **THEN** the turn log records the turn's rolls and choices and the win
