## ADDED Requirements

### Requirement: Turn tempo awards
Hidas nautiskelija SHALL go to the longest completed turn lasting at least two minutes. Kulauttaja SHALL go to the shortest completed turn lasting under twenty seconds. Each SHALL name only one recipient and show the winning duration. Exact ties SHALL go to the earliest qualifying turn in the retained log.

#### Scenario: Inclusive and exclusive thresholds
- **WHEN** the slowest turn takes exactly two minutes and another turn takes exactly twenty seconds
- **THEN** the two-minute turn is eligible for Hidas nautiskelija and the twenty-second turn is ineligible for Kulauttaja

#### Scenario: Several players qualify
- **WHEN** two people complete turns under twenty seconds
- **THEN** only the person with the fastest turn receives Kulauttaja

### Requirement: Turn duration coverage
Turn duration SHALL run from the start of the active turn through its completion by taxi, win, or pass-out. Skipped and removed turns, and turns whose start time is unknown, SHALL be ineligible for tempo awards.

#### Scenario: A match saved before timing was recorded
- **WHEN** a match includes a saved turn without timing data
- **THEN** the result stays in the match history but does not qualify for either tempo award
