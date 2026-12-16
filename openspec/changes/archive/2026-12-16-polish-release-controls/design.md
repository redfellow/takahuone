# Design

## Context

The kit already owns room headers, lobby invite markup, clipboard writes and audio preferences. Vielä yhdet has the more usable invite field and an existing mute preference. Roachlike has a percentage slider.

## Goals / Non-Goals

Share control markup, behavior and structural styles. Keep route formats, per-game audio defaults, stored preferences and theme colors.

## Decisions

- Put copied feedback and its timer in the kit control. Use the same invite affordance in both games and apply each theme's accent to its copied state.
- Share the Vielä yhdet header dimensions and allow controls to wrap on narrow screens.
- Move the percentage slider to the kit. Vielä yhdet retains its mute toggle and settings; Roachlike remains slider-only.
- Keep the landing GitHub link and release version in the host.

## Risks / Trade-offs

Additional controls can cause a second header row at narrower widths. Check both games on desktop and phone, including keyboard interaction.
