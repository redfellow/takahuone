## Context

The table plays the events of each action before it shows the new state. The `wolves` event names the caught players while the shown state still has them on the trail.

## Decisions

- `hunt` in `landscape.ts` plans the whole attack from the places alone: who is caught when, and which wolf goes for whom. The playback uses its times and the trail its wolves, so the two agree without talking to each other.
- The pack keeps its usual speed unless the prospectors are far apart. Then it runs faster, so that the last one is caught within 3.4 seconds.
- The pack has at least three wolves, and one for each caught prospector.
- The stage tells which places have been struck and which prospectors have fled. The trail shows those who have fled at the cabin before the new state arrives.
- With reduced motion, in a hidden tab or when the table is behind the match, only the warning is shown.
- The wolves are drawn by code in `ops/wolves.ts` as a sheet of six frames. Painted ones can take their place under the same names.
