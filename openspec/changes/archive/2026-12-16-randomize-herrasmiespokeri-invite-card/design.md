# Design

## Context

The invite page currently uses the first creature for the foreground card. The displayed portrait and label already come from the room theme.

## Goals / Non-Goals

Show a rotating sample of the Herrasmiespokeri cast. This is a decorative draw before joining.

## Decisions

Choose an index in the existing creature order when the invite page mounts. Advance it every six seconds, wrap at the end of the list and clear the timer when the invite page closes. Preload the next portrait and fade the outgoing art over the new art over 250 milliseconds. Respect the visitor’s reduced motion preference. Derive the caption's ordinal from that index and use the themed strings for the portrait label and serial. Keep Örkkipokka's fixed sample.

## Risks / Trade-offs

Consecutive visits can draw the same card. Verify the initial draw, timed advance and wraparound with a controlled browser clock.
