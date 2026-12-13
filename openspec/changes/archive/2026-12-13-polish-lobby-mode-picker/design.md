## Context

The mode picker competes with the player, character, and drink controls in the main column. A shared command lock applies disabled styling across the lobby while a mode, character, or drink choice is pending.

## Decisions

- Group the picker and guest readout with the invite and settings. The sidebar flows below the main column at the existing narrow breakpoint.
- Track the pending command kind so choices and settings retain command serialization without altering other controls’ appearance.
- Decode the alternate background before applying it, keeping the previous background visible during loading.
- Rename the Finnish mode label and retain the saved mode identifier and taxi rules.
- Use narrower drink tiles and seven columns for the character picker when the main column has room.
- Clip the visible invite in the middle while keeping the full address available to copy.
- Style the confirmed ready state using the same success color as the ready player row.
- Reuse the lane palette for a rising tile fill and reuse the drink glass drawing for the lobby and lane marker. Keep equal-height slots for the different glass shapes.
