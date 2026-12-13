## Context

Room identities persist a numeric portrait index. Every coaster uses a common component to crop the character's card painting.

## Decisions

- Append Minttu, Jörö, Grillari, Kiekko, Tangomies and Hattu to the shared roster to preserve the stored indices of the eight existing portraits. The server derives its selection range and choices from this roster.
- Store all six paintings alongside the current JPEGs at the same aspect ratio and use individual crop coordinates to frame each face. Existing picker, coaster and accessibility behavior applies to all six additions.
