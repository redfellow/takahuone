# Design

## Context

Both games share the native range input in the Takahuone web kit. Each game owns its audio playback.

## Decisions

The range input saves each adjustment and previews at the browser's native change event. A drag produces a preview on release and keyboard adjustments can preview immediately. Each game reuses an existing short effect and its own playback path. The preview uses the new value directly so it can play within the user's gesture.

## Risks / Trade-offs

Browsers may prevent playback until the player interacts. Previews run from the slider gesture, and the saved volume still applies if playback is unavailable.
