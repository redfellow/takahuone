# Tasks

## 1. Artwork and landing selection

- [x] 1.1 Create `hero-bat-signal.webp` as a restrained variant of the current hero and visually verify the signal appears through the second window from the right without changing the scene composition.
- [x] 1.2 Add a one-time 1% landing-page background selection and verify normal loads show the regular image while a forced rare selection shows the variant and stays stable until reload.

## 2. Shared room setting

- [x] 2.1 Add a regular/Bat-Signal setting to room state and `RoomView`, default old and new rooms to regular, and verify room creation and restored room state use the regular setting.
- [x] 2.2 Add a background-change room action that only the host can use in lobby or game, and verify non-host requests are rejected without changing room state.
- [x] 2.3 Add a Finnish host-only control and apply the room setting to lobby and game presentation; verify the host can switch it both ways, a second connected member sees each update, and non-hosts have no control or suggestion/request affordance.

## 3. Integration review

- [x] 3.1 Review the landing and room screens at desktop and phone widths, confirming the Bat-Signal is visible in the intended window, the default remains unchanged, and the host control is usable and correctly labeled.
