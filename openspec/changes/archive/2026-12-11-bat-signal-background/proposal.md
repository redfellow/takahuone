# Proposal

## Why

The landing scene can support a subtle hidden variation that rewards repeat visits while preserving its familiar default. A host-controlled option also lets a group deliberately share the special scene during a room.

## What Changes

- Add a separate Bat-Signal version of the current hero background, with the signal visible in the sky through the second window from the right.
- Keep the regular hero image as the default. On a fresh landing-page load, show the variant with a 1% probability; otherwise show the regular background.
- Add a host-only room setting to switch the Bat-Signal scene on or off for all members. The host can change it during the lobby or game, and the selection is synchronized with room state. Non-host players have no control or way to suggest/request a background change.
- Start each newly created room with the regular background selected.

## Capabilities

### New Capabilities

- `landing-background-variants`: Defines the rare landing-page background variation and the host-controlled, room-wide background selection.

### Modified Capabilities

None.

## Impact

- Art: add a Bat-Signal variant beside `apps/web/public/art/hero.webp`.
- Web: landing background selection in `apps/web/src/main.tsx` and background presentation in `apps/web/src/style.css`; host control in the room UI and Finnish labels in `apps/web/src/strings.fi.ts`.
- Shared protocol and server: add a room background setting to `packages/protocol/src/index.ts`, room state and host-authorized action handling in `apps/server/src/rooms.ts`.
- Validation: add coverage for rare-selection behavior, host authorization, room synchronization, and default/reset behavior.
