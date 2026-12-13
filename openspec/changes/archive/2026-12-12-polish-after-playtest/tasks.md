# Tasks

## 1. Instant win

- [x] 1.1 End the match inside `choose` when the seat's regular pubs plus its pints on unclaimed last rounds reach three, by running the taxi's banking and claiming; verify with Vitest cases for a third pub by choice, two pubs in one turn, a completed pub without a third (turn continues), and the log's "won" entry with the claimed pubs.
- [x] 1.2 Show the crowning straight after the winning choice, with no "Vielä yhdet!" or "Taksi!" in between; verify by updating the Kapakkakuningas e2e test in `game.spec.ts` to win by a choice, for both players and the spectator.

## 2. Steady board and turn panel

- [x] 2.1 Give the turn panel a fixed height per breakpoint, from its tallest state (six options), with its content centred vertically; verify with a Playwright test that the board's and a round's heights stay equal through roll, options, decision and the next player's turn, at desktop and 375×812.
- [x] 2.2 Centre "Vielä yhdet!" and "Taksi!" in the turn panel; verify in the browser at desktop and phone widths, and with the Playwright test above checking that the buttons' centre lies within 10% of the panel's centre.
- [x] 2.3 Dim the unplayable pair in half-usable options further while keeping a 3:1 contrast; verify with screenshots before and after, and a contrast check of the sum's colour on the beer mat.

## 3. Board details

- [x] 3.1 Hide coasters in claimed lanes and keep the sign pin and shutter; verify by extending the regular-pub e2e test to check that the lane has no coaster and the sign still has the owner's.
- [x] 3.2 Lay out the owner label as "Kantapaikka:" and a one-line ellipsised name with the full name in `title` and accessible text; verify with a Playwright check that a 17-letter name does not wrap and that its accessible name is complete.
- [x] 3.3 Delay a roll's throw until a showing pass-out spill and pop-up end; verify with a Playwright test using forced dice that a pass-out followed by an immediate roll shows the spill finishing before `.tray` appears, for the other player and the spectator.

## 4. Night recap

- [x] 4.1 Move "Illan tilastot" into a full-width area under the final board and turn panel, with auto-fit player rows; verify by extending the recap e2e test to check that the recap is below the board and wider than the side column on desktop, and in the single column at 375×812.

## 5. Lobby: invite link and drinks

- [x] 5.1 Make the lobby's Kutsulinkki copy on click and keyboard activation, showing "Kopioitu!", with a hand-copy fallback; verify with a Playwright test that grants clipboard permissions and reads the copied link.
- [x] 5.2 Add `DRINKS`, `look.drink` (missing reads as "lager") and the `set-drink` command to the protocol and server, refused outside the lobby or when not seated; verify with server Vitest cases for setting, shared drinks, refusal during a match, reconnect and a stored room without a drink.
- [x] 5.3 Add the drink picker beside the portrait picker, with Finnish names in `strings.fi.ts`, and colour the lane beer and foam from the active player's drink; verify with a Playwright test that a Siideri player's beer has the cider colour for both players, and with phone screenshots of the picker.

## 6. Bar sounds

- [x] 6.1 Update `docs/sound-brief.md` with clink, can and pour ambience takes, and ask Codex to make them (self-made or CC0, recorded in `SOURCES.md`); verify that the files exist, play, and keep the audio folder under about 450 KB.
- [x] 6.2 Replace the murmur scheduler with a random bar sound every 30–80 s, through the existing ducking and low-pass; verify with Vitest on the scheduling and take choice, and by listening in the browser.

## 7. Performance

- [x] 7.1 Record Chrome traces of a throw, a pint move with beer, a taxi and a blackout on a lively board at 4× CPU throttling, and list the frames over 50 ms with their causes; verify that the findings are written into this change's design.md.
- [x] 7.2 Fix the causes found, keeping the same look; verify with new traces showing no frame over 50 ms during a throw on a mid-range laptop, and that the full Playwright suite passes.

## 8. Integration

- [x] 8.1 Play a full two-player match with a spectator in the browser at desktop and phone sizes, with motion on and reduced; verify that no console errors appear, then run `npm run check` and `npm run test:e2e`.
- [x] 8.2 Capture before-and-after screenshots of the turn panel's states, a claimed lane, the recap, the lobby pickers and the copied invite for the pull request.
