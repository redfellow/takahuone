# Design

## Context

The landing page currently uses `/art/hero.webp` as a CSS background. Room settings are held in the server's `Room` state, serialized through the existing store, exposed in `RoomView`, and changed through host-authorized room actions. See `proposal.md` and `specs/landing-background-variants/spec.md` for motivation and user-visible behavior.

## Goals / Non-Goals

**Goals:**

- Keep the base hero image intact and add a separate Bat-Signal variant.
- Make the initial landing selection rare and stable for one page load.
- Let the host change the room-wide background in both lobby and game views, with immediate state broadcast.

**Non-Goals:**

- Changing the game's visual theme, dice artwork, or other room settings.
- Persisting a host's choice between separate rooms.
- Adding a user preference to opt into or out of the landing-page random selection.

## Decisions

- Store the alternate artwork as a second asset, and select between the two through a BEM modifier on the page root. This keeps the original asset unchanged and avoids embedding selection logic in asset paths throughout CSS.
- Roll once when the landing component initializes, at a 1% probability, rather than on re-render. Room views use the server-provided setting instead of the landing roll.
- Add a boolean background setting to the server room state and `RoomView`, and a host-only command to change it. Reuse the existing revision, persistence, and broadcast path so reconnecting members and all connected clients receive the same setting.
- Place the host control in the shared session header so it remains available in both lobby and active-game views. Render the labeled Finnish checkbox/switch only for the host; do not provide non-hosts with a suggestion or request path. The server independently enforces host authorization.
- Initialize the setting to regular for each room. Existing stored room JSON may not have the new field, so normalize missing values to regular when loading persisted rooms.
- Generate the art as a restrained edit to the current hero: the signal appears in the second window from the right, with composition and lighting otherwise retained.

## Risks / Trade-offs

- [The generated variant may drift from the base scene] → Use the current hero as the edit reference and compare the two before adding the asset.
- [A client-only landing roll can make the alternate image rare in aggregate but not guaranteed per visit] → Keep the probability explicit and the selection fixed per page load; the host control provides deterministic access.
- [Old room records omit the new setting] → Treat an absent value as regular during room hydration.

## Migration Plan

No database migration is needed because room records are JSON and the new field has a regular-background fallback. Deploy the new asset and client/server code together. Roll back by restoring the prior code and hero asset; unknown room JSON fields are already serialized with room state.
