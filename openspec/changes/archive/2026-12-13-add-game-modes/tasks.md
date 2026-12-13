## 1. Rules

- [x] 1.1 Add `GAME_MODES`, `GameMode`, the optional `Match.mode`, `modeOf` and a `mode` parameter to `createMatch`
- [x] 1.2 Make `step` jump other seats' coasters in Pikakierros
- [x] 1.3 Add `taxiBlocked` and refuse a blocked taxi in Tukos, leaving the winning choice unguarded
- [x] 1.4 Test jumps, the cap, classic behaviour, the blocked taxi, freeing it, and the unblocked win

## 2. Protocol and server

- [x] 2.1 Add the `set-mode` command and `mode` to `RoomView`
- [x] 2.2 Store the mode on the room, default old saves, pass it to new matches and rematches
- [x] 2.3 Make `set-mode` host-only and lobby-only, clearing ready marks and the countdown
- [x] 2.4 Test the host check, the lobby check, the reset, rematch and loading an old save

## 3. Web

- [x] 3.1 Add the Finnish mode names and rules to `strings.fi.ts`
- [x] 3.2 Show the mode picker to the host and the mode sign to others in the lobby
- [x] 3.3 Show the mode in the top bar and the rules dialog during a match, and name it in the recap
- [x] 3.4 Disable the Taxi button with its reason when blocked
- [x] 3.5 Add a browser test: the host picks a mode, another player sees it, and a blocked taxi is refused

## 4. Review fixes

- [x] 4.1 Preview Pikakierros moves with the rules' own step, and record each choice's rise for the result line and the hop animation
- [x] 4.2 Log a taxi's banked rounds for the recap, and name every mode in the recap
- [x] 4.3 Refuse a ready tap made for a mode the host has since changed
- [x] 4.4 Reserve the Tukos reason's line in the turn panel's sizer
- [x] 4.5 Test the lost double step, removed seats, the end screen, jump events, pass-out chances and the Pikakierros preview in the browser
