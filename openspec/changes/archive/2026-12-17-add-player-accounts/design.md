# Design

## Context

The kit hosts room membership and writes final room state to SQLite. Roachlike also keeps a room recap. Vielä yhdet and Kaamoskuume have final match state and game-specific recaps. The current browser storage holds room names and tokens, and an invite holder can reclaim an offline guest seat by name.

## Goals / Non-Goals

**Goals**

- Keep personal history available across devices without making guest play depend on Google.
- Derive results from persisted game state and keep player account identifiers private.

**Non-Goals**

- Public profiles, leaderboards and migration of legacy recaps into personal history.
- Extending room lifetime for the sake of profile history.

## Decisions

### Authentication and seat ownership

Use Google Identity Services with server-side verification of the signed ID token and login request. Associate Google's verified subject with a generated account ID. Issue an expiring, revocable Takahuone session in a secure HTTP-only cookie and protect account writes against cross-site requests. Retain the local account ID and provider subject. Use the same session lookup for protected HTTP requests and account-linked Socket.IO joins, and revalidate authorization when a protected socket continues acting after session renewal or revocation.

Account-linked members are recovered by account ID. Keep the existing guest token and same-name recovery paths for guest seats. Preserve in-progress guest result ownership when someone rejoins by name without the original browser proof. Start later matches with the browser then controlling that seat. A guest returning with the room token and original browser identity can link their seat to their account. The new ownership applies to future matches. The running match keeps its original attribution.

### Results and atomic writes

The kit accepts a summary from each game's server contract. It includes the match ID, finish time, player IDs, display names and game-defined outcomes. Use the final seats and winner or loser IDs. Use Roachlike's participant list to also include replaced players. Fix the result identity of each participant when they take part. Persist this private attribution across a restart. Identify computers from server membership and write personal rows only for humans.

Write the summary and account history or guest delivery rows in the SQLite transaction that saves the final room transition and its command receipt. Computer moves, kicks and early ends use the same path. Key history by account and match. Store historical display names and computer flags rather than references to other profiles. Keep room recaps independent.

### Guest collection and import

Issue a random, same-origin HTTP-only guest identity, independent of room tokens and retained on sign-in. Persist delivery rows for one hour from match completion, independently of room deletion. The guest browser fetches and stores signed summaries in local storage when it returns, including from the profile import screen. Use a persistent signing key and bind the receipt to the guest identity and match. A guest who collected a signed receipt during the hour can still import it later with the original browser identity.

Validate receipt signatures and browser ownership on import. Record the claim and upsert the account entry in one transaction. Keep a claim key so that replay from another account is refused, including after the delivery row expires. Keep only the minimal claim marker after account deletion. Return a per-entry result so local storage can keep entries that were not confirmed. Multiple accounts sharing a browser see an explicit import preview before a claim.

### Profile defaults and image storage

Store the name and one stable built-in identifier, custom selection, or automatic choice in the profile. Apply that choice when joining a new room or obtaining the initial look for another game. Profiles with earlier per-game settings use their first saved valid choice until the player saves a new default. Existing room choices take precedence and colours remain allocated by each game's rules.

On the server, accept only single-frame JPEG, PNG or WebP under 512,000 bytes and 257–4096 pixels on both sides. Decode, auto-orient, crop to a centered square and re-encode a 256 × 256 WebP with metadata removed. Keep one current asset per account in persistent storage with a generated asset ID. Serve the processed asset through a server-controlled route. Room clients fall back to their built-in artwork if a custom image is removed. Kaamoskuume uses it in player badges and keeps the built-in prospector sprite on the trail.

## Risks / Trade-offs

- Clearing the guest cookie or browser storage can lose the ability to import unclaimed history. The import preview should explain which browser's results it found.
- Name-based guest recovery can continue play, but supplies no proof of ownership for results attributed to a previous browser.
- A player may appear under different names over time. History shows the names used at the time of each match.

## Migration Plan

Add SQLite tables incrementally while preserving existing room records. Old rooms have no account or guest attribution until the feature establishes it. Set `TAKAHUONE_GOOGLE_CLIENT_ID` to a Google Identity Services web client ID and register the published HTTPS origin with Google. The database holds sessions, the generated receipt signing key and processed artwork, so backups carry them to a restored deployment. Preserve the existing guest play path when Google is unavailable. Keep the added tables and uploaded artwork on disk if the deployment is rolled back.
