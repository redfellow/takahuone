## MODIFIED Requirements

### Requirement: What happened is shown to everyone
After each action, every viewer SHALL see the dice and the move that followed, what was taken or dropped, and when the wolves attacked. When an expedition ends, the table SHALL show what each player brought back, with values, and what they lost, until the viewer closes it. A picture SHALL show at a glance whether anyone brought gold home.

#### Scenario: Another player's roll
- **WHEN** another player rolls and moves
- **THEN** the viewer sees the dice first and then the prospector walking to the new space

#### Scenario: Expedition ends
- **WHEN** an expedition ends with one player caught outside
- **THEN** every viewer sees the others' gold with its values and that the caught player lost theirs

#### Scenario: Nobody brings gold home
- **WHEN** an expedition ends and no player brought gold back
- **THEN** the results open with the picture of the lost gold instead of the one of a safe return

## ADDED Requirements

### Requirement: The wolves attack on the trail
When the wolves come, a pack SHALL run in along the trail from the right and pounce on every caught prospector, the furthest one first. A cloud of snow SHALL hide each bite, and the prospector SHALL then bolt to the cabin. The camera SHALL go with the pack unless the viewer has taken it over. A warning that names the caught players SHALL show above the trail, and the torches, the load, the players and the turn SHALL stay in sight. The caught prospectors SHALL stay at the cabin while their gold is buried.

#### Scenario: Two players are caught
- **WHEN** the torches run out with two prospectors on the trail
- **THEN** the pack reaches the one further out first and the other one after that, and each disappears in a cloud of snow and runs home

#### Scenario: Only the warning
- **WHEN** the wolves come and the viewer has chosen reduced motion
- **THEN** the viewer sees the warning with the names, and the caught prospectors are at the cabin at once
