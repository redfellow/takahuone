# personal-match-history Specification

## Purpose

Keep a player's Takahuone results available after a room closes and let guests bring their verified results into an account.

## Requirements

### Requirement: Private cross-game history
Takahuone SHALL record one personal result for each participating signed-in human when a match ends. The owner's history SHALL show the game, date, their outcome and the other participants' names, with computer opponents identifiable. Account history SHALL survive room expiry and server restart and SHALL be accessible only to its owner.

#### Scenario: Room expires after a match
- **WHEN** a signed-in player opens their profile after the original room expires
- **THEN** the finished match is still listed

#### Scenario: Spectating
- **WHEN** a person observes a match without taking a seat
- **THEN** that match does not appear in their personal history

### Requirement: Game-defined outcome
Personal history SHALL use each game's rules for wins and losses and SHALL show early endings without a winner and departures without adding them to win or loss totals.

#### Scenario: Roachlike finishes normally
- **WHEN** Roachlike names a losing seat
- **THEN** the final occupant of that seat loses and the other remaining players win

#### Scenario: Vielä yhdet finishes normally
- **WHEN** Vielä yhdet names a winning seat
- **THEN** that player wins and the other remaining players lose

#### Scenario: Kaamoskuume shares a win
- **WHEN** Kaamoskuume declares multiple winners
- **THEN** each of them sees a shared win and the remaining non-winners see a loss

#### Scenario: A seat changes hands
- **WHEN** a Roachlike player is replaced mid-match
- **THEN** their personal result shows that they left and the final occupant receives the seat's outcome

#### Scenario: A match ends early
- **WHEN** the host ends a match before it has a winner or loser
- **THEN** remaining players see an unfinished result

### Requirement: Wins and losses by game
Takahuone SHALL show separate win and loss totals for each game above the account's match history. The totals SHALL cover the full history, count shared wins as wins, and exclude unfinished matches and departures.

#### Scenario: History has more than one page
- **WHEN** a signed-in player views the first page of a longer history
- **THEN** the totals include eligible results from every page

### Requirement: Guest results collection
Takahuone SHALL make a guest result available to the guest browser for one hour after match completion. The guest browser SHALL keep collected results in local storage and retain them after the collection window closes.

#### Scenario: Guest reconnects within an hour
- **WHEN** the guest returns within one hour using the same browser identity
- **THEN** it collects the result even if the room has closed or expired

#### Scenario: Guest returns after an hour
- **WHEN** the guest returns after the collection window without having collected the result
- **THEN** the missed result is unavailable and results already in the browser remain visible

### Requirement: Import verified guest results
Takahuone SHALL let a signed-in player review and import verified results collected by that browser. Each guest result SHALL be claimable by at most one account, and importing SHALL create at most one history entry per account and match.

#### Scenario: Import with a retry
- **WHEN** the browser submits the same valid results after an interrupted response
- **THEN** the account has one entry per match and the browser clears only the entries the server confirms

#### Scenario: Unproven guest result
- **WHEN** a submitted result was edited, belongs to another browser or was claimed by another account
- **THEN** it is refused and creates no account history
