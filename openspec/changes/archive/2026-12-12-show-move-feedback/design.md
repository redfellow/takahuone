# Design

## Context

The server snapshots already include the accepted pairing, authoritative pint positions and completed turn log.

## Goals / Non-Goals

Show the movement and its result on desktop and phone. Board art, layout, cup holder styling and game rules are outside scope.

## Decisions

Derive the result from the latest accepted pairing or completed turn. Animate the confirmed pint over measured round centers so the hop distances follow the existing responsive board. Time a short overlay on each landed round from the same clock as the hops, with the pint at the right edge and the flash beneath the pieces. Read the initial snapshot without replaying it. Use the existing motion preference and destination styling for static feedback.

## Risks / Trade-offs

A later game action can interrupt an animation. The newest server snapshot always takes precedence.
