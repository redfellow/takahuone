## Why

Playing over the Cloudflare tunnel on phones showed blank coasters for about ten seconds, a lost "Olen valmis" tap when two players readied at once, and the remaining phone audit items: a sideways phone needed scrolling for every throw, pop-ups covered the board while the turn panel stood empty, "Olen valmis" sat far down the lobby, and some touch targets were under 44 px.

## What Changes

- Coasters load a small pre-cut head per character (`npm run portraits`), 612 KB for all seventeen instead of 3 MB of paintings.
- A ready, portrait or drink choice is applied even when the room changed since the sender's last state.
- A phone held sideways puts the turn panel beside the board, which fits the screen.
- On phones, pass-out, taxi and regular-pub pop-ups cover the turn panel instead of the board.
- The lobby's "Olen valmis" bar stays at the bottom of a phone's screen.
- Touch screens get 44 px buttons, larger checkboxes and a larger tap area on a claimed pub's owner tab.

## Capabilities

### Modified Capabilities
- `persistence`: stale-revision exceptions for the player's own lobby choices.
- `visual-presentation`: sideways phones, pop-up placement on phones, sticky lobby ready bar, touch targets.

## Impact

`apps/server/src/rooms.ts`, `apps/web/src/{ui.tsx,portraits.ts,Table.tsx,Session.tsx,style.css,effects/layout.ts}`, `ops/portrait-heads.ts`, `apps/web/public/coasters/heads/`.
