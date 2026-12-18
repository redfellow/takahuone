# kaamoskuume/visual-presentation Specification

## Purpose

Makes the state of an expedition readable at a glance during a video call: who is where, what they carry and what it costs them, how many torches are left, and what just happened.

## Requirements

### Requirement: The trail is a landscape
The trail SHALL run from the cabin on the left to its far end on the right, through a landscape with depth: sky, fells, forest and snow. The view SHALL follow the prospectors by itself: it widens as they go further and closes in as they return, and the prospector in turn SHALL always be in it. The viewer SHALL be able to zoom with the mouse wheel, buttons or two fingers, to move the view by dragging, and to hand the view back to follow the game. An overview SHALL always show the whole trail, its gold, every prospector and the part in view.

#### Scenario: Going further
- **WHEN** the furthest prospector walks on from the sixth space to the twelfth
- **THEN** the view widens so that the trail from the cabin to a little beyond them is shown

#### Scenario: Looking around
- **WHEN** a viewer turns the mouse wheel over the landscape
- **THEN** it zooms around the pointer, the page does not scroll, and a button returns the view to following the game

### Requirement: Day turns into night
The light of the landscape SHALL follow the torches left: full daylight when an expedition starts, dusk at about half and night when they run out. Each prospector on the trail SHALL hold a torch in a mitten that lights the snow around them, and its light SHALL shrink as the last torches burn. Prospectors, gold levels and marked spaces SHALL stay readable in every light.

#### Scenario: Few torches left
- **WHEN** five of 25 torches are left
- **THEN** the landscape is dark except around the prospectors and the cabin, and the levels of all gold in view can still be read

### Requirement: The trail shows the whole expedition
The table SHALL show the cabin and every space of the trail in walking order, with each gold piece's level, the size of each stash, the empty pits, and where each player stands and which way they face. Levels SHALL be told apart by shape and by a number of dots, and digits SHALL be used only for points, so that a level is never taken for a value.

#### Scenario: Reading the trail
- **WHEN** a match is running
- **THEN** players and spectators can follow the trail from the cabin to its far end and see every player's place and direction

### Requirement: Torches and loads
The table SHALL always show the number of torches left and the number of the expedition. For each player it SHALL show what they carry, the gold they have brought back, and their score so far. The torches that the player in turn burns with their present load SHALL be marked among those left. The last turn of an expedition SHALL be announced.

#### Scenario: Torches run out
- **WHEN** the torch supply reaches 0 at the start of a turn
- **THEN** the table tells everyone that this is the last turn before the wolves come

### Requirement: Torches go out in sight
When a turn burns torches, everyone SHALL see them go out one by one at its start, and see whose load burns them. The gauge SHALL warn when a third of the torches are left, and more strongly when five are left.

#### Scenario: A load burns torches
- **WHEN** the turn of a player whose load burns two torches starts
- **THEN** every viewer sees two torches go out one after the other, with the number of them shown at that player

### Requirement: The cost of a load
The table SHALL show the viewer what their load costs: the torches it burns at the start of each turn and the steps it takes from each roll. When they stand on gold, it SHALL show both costs as they would be after taking it. The throw SHALL be shown as a sum: the dice and the gear, less the load, make the steps. The viewer SHALL be told that the first piece costs nothing.

#### Scenario: About to take a third piece
- **WHEN** a player who carries two pieces stands on gold
- **THEN** they see that each turn would burn two torches instead of one and each roll lose two steps instead of one

### Requirement: Gear is seen
The prospectors on the trail SHALL wear the gear of the expedition, and the table SHALL show the gear and the steps it adds beside the number of the expedition. The lobby SHALL tell the torches and the gold of a match with the players seated now.

#### Scenario: Second expedition
- **WHEN** the second expedition starts
- **THEN** every prospector wears a beanie and the throw shows one step more

#### Scenario: A third player sits down
- **WHEN** a third player takes a seat in the lobby
- **THEN** the lobby tells of 30 torches and 40 pieces of gold

### Requirement: Burial shows its result
A player who buries gold SHALL see the stashes it forms at the far end of the trail while they choose the order, and the results of the expedition SHALL list all new stashes.

#### Scenario: Choosing the order
- **WHEN** a caught player picks the first piece to bury
- **THEN** the stash it joins is shown at once with its levels

### Requirement: Clear choices on your turn
The player in turn SHALL see only the choices that are legal, and the choice to roll SHALL tell how many torches the turn burnt and how much the load slows them. Everyone else SHALL see whose turn it is and what they are deciding.

#### Scenario: On the trail
- **WHEN** it is the turn of a player on the trail who has not turned back
- **THEN** they can roll onwards or turn back and roll

#### Scenario: On a gold piece
- **WHEN** a player has landed on gold
- **THEN** they can take it or leave it, and they see its level

### Requirement: Advice before rolling
Before a player rolls, the table SHALL show them the fewest and the most steps their load allows, mark every space that the roll can end on in each direction they may choose, and estimate how many turns the way to the cabin takes. It SHALL warn when the torches are likely to run out before the player gets home. The advice SHALL use public information only and SHALL be shown only to the player in turn.

#### Scenario: Carrying three pieces
- **WHEN** a player who carries three pieces is about to roll
- **THEN** they see that the roll gives 0–3 steps, and the spaces those steps reach are marked on the trail

#### Scenario: Too late to turn back
- **WHEN** the expected turns to the cabin are more than the torches are likely to last
- **THEN** the player sees a warning before choosing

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

### Requirement: Prospectors comment on the trail
When a prospector takes or drops gold, comes home or cannot move, a Finnish comment SHALL appear by them on the trail for everyone, with a picture of the gold if it was taken or dropped. A longer comment SHALL stay longer. Gold of different levels SHALL have different comments.

#### Scenario: Taking gold
- **WHEN** a prospector takes a piece of gold
- **THEN** everyone sees a speech bubble above them with the gold and a comment, and it goes away by itself

### Requirement: Final standings
When a match ends with a winner, the table SHALL show all players in order with their scores and gold per expedition and name the winner or winners. The host SHALL be able to start a rematch or return to the lobby from there. The trail SHALL not be shown behind the standings. The standings SHALL use the full width of the table, and the scores SHALL not be repeated beside them.

#### Scenario: Shared win
- **WHEN** a match ends with two winners
- **THEN** both are named as winners

### Requirement: Achievements
The final standings SHALL include humorous achievements in Finnish for what players did during the match, each with its holders and the reason it was given. An achievement for the most of something SHALL go only to a sole leader who passed its minimum. Others SHALL be shared by everyone who met the condition. Achievements SHALL not affect the result, and a match that was ended early SHALL give none. The host's buttons for a new match and the lobby SHALL stay on screen however many achievements there are.

#### Scenario: Most torches burnt
- **WHEN** a match ends and one player burnt more torches than anyone else, and at least 12
- **THEN** they alone get the achievement for it, with the number of torches

### Requirement: Playable on a phone
On a phone-sized screen the landscape, the torches and the current choices SHALL fit the width of the screen without sideways scrolling, and the choices SHALL stay on screen while it is the viewer's turn. A phone held sideways SHALL show the turn controls beside the landscape.

#### Scenario: Phone in portrait
- **WHEN** a player takes their turn on a 390 px wide screen
- **THEN** the page does not scroll sideways and the buttons for their choices are visible

#### Scenario: Phone sideways
- **WHEN** a match is shown on an 844×390 screen
- **THEN** the turn controls stand beside the landscape and do not cover it

### Requirement: Reduced motion
With reduced motion chosen in the app or the system, dice, moves and attacks SHALL be shown at once without animation, and nothing SHALL be left out.

#### Scenario: Reduced motion
- **WHEN** a viewer with reduced motion watches another player roll
- **THEN** the dice and the new place appear at once

### Requirement: Rules at hand
The rules SHALL be available in Finnish on the join page, in the lobby and during a match, and SHALL cover torches, turning back, moving, digging, the wolves, stashes and winning.

#### Scenario: Reading the rules during a match
- **WHEN** a player opens the rules during a match
- **THEN** they see the rules in Finnish and the match goes on behind them

### Requirement: Tutorial
The game SHALL offer the shared tutorial. Its lessons SHALL cover the goal, the roll, the levels of gold, the free first piece, the cost of the next ones, turning back, pits, stashes, the burning torches, running late, the last turn, the burial and the gear, each when the match first gives a reason to. A lesson SHALL leave the choices of the turn usable.

#### Scenario: The second piece of gold
- **WHEN** a learner who carries one piece first stands on another
- **THEN** the tutorial tells that from now on each piece costs a step of every roll and a torch on every turn, and the learner can take or leave the gold without dismissing the lesson

### Requirement: Sounds follow the volume setting
The game SHALL play short sounds for rolling, walking, taking gold, the viewer's turn, the wolves and the end of the match, and for the start of the match and the torches that go out, and the night SHALL be heard when the torches sink to 15 and to 5. They SHALL follow the shared sound and volume settings. The game SHALL be fully playable without sound.

#### Scenario: Sound turned off
- **WHEN** a player has turned sound off
- **THEN** the game makes no sound and every event is still visible

### Requirement: The wolves attack on the trail
When the wolves come, eyes SHALL gleam among the trees, and each caught prospector SHALL be attacked by a wolf of its own that stalks out of the forest, sprints and pounces from the side of the wild, the furthest prospector first. The wolves SHALL not move in step or cover each other. A low spray of snow SHALL hide each bite so that nothing of the prospector shows through it, and the prospector SHALL then bolt to the cabin. Unless the viewer has taken the camera over, it SHALL frame each attack until it has landed.

#### Scenario: Two players are caught
- **WHEN** the torches run out with two prospectors on the trail
- **THEN** a wolf comes for the one further out first and another wolf for the other one after that, and each prospector disappears in the snow and runs home

#### Scenario: Only the warning
- **WHEN** the wolves come and the viewer has chosen reduced motion
- **THEN** the viewer sees the warning with the names, and the caught prospectors are at the cabin at once

### Requirement: The table stays readable during the attack
A warning that names the caught players SHALL show above the trail, and the torches, the load, the players and the turn SHALL stay in sight. The caught prospectors SHALL stay at the cabin while their gold is buried.

#### Scenario: Burying after the attack
- **WHEN** the attack is over and a caught player buries gold
- **THEN** their prospector stands at the cabin, and the torches and the turn are in sight

### Requirement: The table fills the window
In a window with room for two columns, the table SHALL use the full width and height of the window, with the landscape taking the space that the torches, the side panel and the turn controls leave. The landscape SHALL keep its height from turn to turn, except while a player chooses the order of burial. A list of prospectors that does not fit beside the landscape SHALL scroll there without making the page longer. On screens larger than about 2000×1100 px everything on the table SHALL grow with the window, up to 1.4 times.

#### Scenario: Laptop window
- **WHEN** a match is shown in a 1870×930 window
- **THEN** the table is as wide as the window, its turn controls are on screen and the page does not scroll

#### Scenario: Big screen
- **WHEN** a match is shown in a 2800×1400 window
- **THEN** the texts, the panels and the landscape are 1.4 times as large, and the page does not scroll

### Requirement: The caught are crossed out
Those whom the wolves caught SHALL be crossed out with a red X over their picture, by the cabin and on their player cards, where the card SHALL also say it in words. The mark SHALL be there while the caught bury their gold and after the expedition has ended, and SHALL go away when the player's next turn has been played. The results of the expedition SHALL cross out the same players, also those who carried no gold.

#### Scenario: Everyone is back at the cabin
- **WHEN** an expedition ends with one of three players caught outside
- **THEN** every viewer sees an X over that player by the cabin, on their card and in the results, and none over the other two

#### Scenario: Caught with empty hands
- **WHEN** the wolves catch a player who carries no gold
- **THEN** the results cross the player out and say that the wolves caught them

#### Scenario: Leaving again
- **WHEN** a crossed-out player rolls on the next expedition
- **THEN** their X goes away and the others keep theirs until their own turns
