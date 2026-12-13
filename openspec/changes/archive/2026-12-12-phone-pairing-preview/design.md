# Design

## Context

The table already computes a pairing's projected pint positions and shows them on hover or focus.

## Decisions

Touch stores a local selection for the current roll. A separate button submits the existing choose command once it is available. Pointer and keyboard activation continue to submit directly. The board keeps real pints and renders the prospective cells and final ghost pint alongside them. The confirmation button scrolls into view when needed and the panel stays in flow on short phones to keep it clear of the board.
