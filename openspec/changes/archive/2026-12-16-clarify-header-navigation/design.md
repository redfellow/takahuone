# Design

## Context

The invite and room headers currently use the game logo as a link to the Takahuone home page. The room lobby belongs to the whole table.

## Decisions

Use the Takahuone door and wordmark as the home link on the front page and in the two-logo header. The game wordmark identifies the room or invite. Only the host gets a lobby button around the game mark when a match is displayed. The existing room confirmation handles departures and early match endings.

Extend the host's lobby command with explicit consent to end a running match. Use the existing match-ending path to preserve history and reset the match in the same room write. The existing revision check guards against stale confirmations.

## Risks / Trade-offs

The two logos take more header space. The shared header wraps its other controls on narrow screens.
