# Örkkipokka

Örkkipokka is a bluffing card game for 2–6 friends, playable in Finnish in [Takahuone](../../README.md). Its default theme is also called Örkkipokka; Herrasmiespokeri is the alternate theme. The game's internal ID is `roachlike`. Use a separate voice or video call if you want one.

## Run and maintain it

Follow the [Takahuone setup](../../README.md#running-it) from the repository root, then select Örkkipokka on the landing page. Use separate browser profiles to try multiple seats locally. The [Takahuone release and deployment guide](docs/releasing.md) covers the shared container; the [deployment switch](../../README.md#moving-from-standalone-roachlike) covers moving away from the old standalone service.

| Area | Source |
| --- | --- |
| Game state, rules, private views, predictions and achievements | [`src/rules`](src/rules/) |
| Game server adapter and command protocol | [`src/server.ts`](src/server.ts), [`src/protocol.ts`](src/protocol.ts) |
| Table, theme views and Finnish UI | [`src/web`](src/web/) |
| Art and sounds | [`public`](public/), served under `/games/roachlike/` |
| Browser scenarios | [`tests/e2e`](tests/e2e/) |
| Shared rooms, transport, storage and UI | [`packages/kit`](../../packages/kit/) |

## Specifications and history

The canonical game specs are under [root OpenSpec: Örkkipokka](../../openspec/specs/roachlike/); shared requirements live alongside them in [root OpenSpec](../../openspec/specs/). Start new changes in the [root changes directory](../../openspec/changes/). The [migration index](openspec/migration-index.md) maps current specs to legacy documentation and the [archived standalone changes](openspec/changes/archive/), which remain historical records.

## Credits

Cockroach Poker was designed by Jacques Zeimet and published by Drei Magier Spiele in 2004. See the [Wikipedia article](https://en.wikipedia.org/wiki/Cockroach_Poker).

[Sound effects by elevenlabs.io](SOURCES.md#sound-effects-by-elevenlabsio) are for noncommercial use only. See the [asset credits](SOURCES.md) for all sources and terms.
