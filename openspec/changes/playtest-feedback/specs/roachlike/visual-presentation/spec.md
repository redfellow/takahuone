# roachlike/visual-presentation Specification Delta

## MODIFIED Requirements

### Requirement: Table layout
The table SHALL show the person's own hand below the play area, the current claim in the centre and a compact panel for each seat. Each panel shows the name, coaster, hand count and the exposed cards grouped per creature with counts. A stack at threshold−1 SHALL be marked as dangerous. The seats in the current claim path SHALL be emphasised. When a card is handed to another seat, the handed card SHALL visibly travel from the sending seat's panel into the receiving seat's panel, and the receiving panel SHALL be highlighted on arrival. With reduced motion on, the card SHALL not travel and the receiving panel SHALL instead show a static highlight long enough to be seen. The layout SHALL be playable in a portrait mobile viewport.

#### Scenario: Seat panel contents
- **WHEN** a match is in progress
- **THEN** each seat shows its hand count and per-creature exposed counts, and the seat that must act is marked active

#### Scenario: Handoff destination on mobile
- **WHEN** a card is passed to another seat in a portrait mobile viewport
- **THEN** the card animates into the receiving seat's panel and that panel is highlighted

#### Scenario: Handoff destination with reduced motion
- **WHEN** reduced motion is on and a card is passed to another seat
- **THEN** no card animates and the receiving seat's panel shows a static highlight for about a second

### Requirement: Themes change presentation only
A theme SHALL change only card names and art, the card back, colours, theme wording and achievement title/copy. Rules, achievement conditions and sounds SHALL stay the same.

#### Scenario: Same rules in another theme
- **WHEN** a match uses Herrasmiespokeri
- **THEN** its threshold, actions and sounds are the same as in Örkkipokka

### Requirement: Shipped theme packs
The app SHALL ship Örkkipokka (default and fallback) and Herrasmiespokeri. Herrasmiespokeri SHALL map the eight creatures to Härvääjä, Kiltti, Tilasto, Murre, Lurkki, Viilaaja, Nippeli and Pamppu.

#### Scenario: Herrasmiespokeri labels
- **WHEN** a match uses Herrasmiespokeri
- **THEN** cards use its eight names and portraits

## REMOVED Requirements

### Requirement: Distinct, stable player icons
**Reason**: The drawn icons are replaced by the group's coasters.
**Migration**: See `roachlike/player-looks`. Rooms saved with icons get coasters when they are restored.
