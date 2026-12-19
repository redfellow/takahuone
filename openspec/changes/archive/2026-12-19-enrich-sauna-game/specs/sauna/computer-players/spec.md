## MODIFIED Requirements

### Requirement: Computers play whole matches
Computer players SHALL always make legal moves. They SHALL mix honest cards, lies and passes, and challenge more readily when a claim is unlikely or a trophy is at stake. Cards that earlier challenges have shown SHALL count when they judge a claim.

#### Scenario: Computers alone
- **WHEN** computer players play whole matches with 2–6 seats in both modes
- **THEN** every move is legal, every match ends, and every card is accounted for

#### Scenario: All copies seen
- **WHEN** challenges have shown every copy of the card that is claimed
- **THEN** a computer player is more likely to challenge the claim than if it had seen none
