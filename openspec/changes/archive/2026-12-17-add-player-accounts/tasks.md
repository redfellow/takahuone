# Tasks

## 1. Match result contracts

- [x] 1.1 Add and test the shared result contract and the Vielä yhdet, Roachlike and Kaamoskuume result projections. Cover wins, shared wins, losses, unfinished matches and removed or replaced participants.

## 2. Accounts and result persistence

- [x] 2.1 Add SQLite account, session and profile storage plus Google sign-in, session revocation and account deletion. Test repeat sign-in, invalid credentials, existing database migration and deletion.
- [x] 2.2 Resolve signed-in session and guest browser identity for room joins. Snapshot participating owners at match start and replacement, and cover cross-device resume, guest name recovery, protected seats and restart.
- [x] 2.3 Persist account results and expiring guest deliveries atomically with the final room transition. Cover final moves, computer moves, early endings, room expiry, restart and retries.
- [x] 2.4 Add private account history and guest collection and import endpoints. Test the one-hour boundary, later import of collected receipts, invalid receipts, conflicting claims and retry after a successful import.

## 3. Profile and browser history

- [x] 3.1 Add the shared Finnish profile and history screens, Google sign-in button, sign-out and deletion. Verify account and guest flows at desktop and phone sizes.
- [x] 3.2 Store collected guest receipts in local storage and add the review and import flow. Test returning after a missed finish, account switching and cleanup after partial confirmation.
- [x] 3.3 Add profile name and look preferences and validated custom coaster upload, replacement and removal. Cover limits, invalid files, ownership and device persistence.
- [x] 3.4 Apply saved defaults when joining and integrate custom art into all three games. Test occupied portrait fallback, room choices, reconnect and game switching.

## 4. Integration verification

- [x] 4.1 Run `npm run check` and affected browser scenarios. Verify a guest match imported on sign-in, a later match saved directly and history and defaults recovered on a second device. Capture screenshots for the PR.

## Workflow follow-up

- Sync the deltas and archive the complete change in the implementation PR. Update the player identity spec purpose to include optional accounts.
