# Snägäri

Snägäri is a bluffing and deduction game for 2–6 friends, playable in Finnish in [Takahuone](../../README.md). You sell food at a late-night grill in Tampere. You see what everyone has in the kitchen except your own card. Take orders, keep a straight face, and ring the bell when someone has sold food that is not there. The name is a working title.

![Snägäri: four sellers' kitchen cards, the board of orders, and the choice between an order and the bell](docs/screenshots/table-desktop.jpg)

## Run and maintain it

Follow the [Takahuone setup](../../README.md#running-it) from the repository root, then select Snägäri on the front page. Add computer sellers in the lobby to try it alone.

| Area | Source |
| --- | --- |
| Cards, rules, private views, awards and computer sellers | [`src/rules`](src/rules/) |
| Game server adapter and command protocol | [`src/server.ts`](src/server.ts), [`src/protocol.ts`](src/protocol.ts) |
| Table, lobby, synthesized sounds and Finnish texts | [`src/web`](src/web/) |
| Pictures, served under `/games/snagari/` | [`public`](public/), listed in [`src/web/assets.ts`](src/web/assets.ts) |
| Browser scenarios | [`tests/e2e`](tests/e2e/) |

The requirements are in [OpenSpec](../../openspec/specs/snagari/). In development, `POST /api/test/snagari-cards {roomId, cards, match}` puts chosen cards on top of the next deck.

## Credits

The game that inspired the rules is in [Takahuone's credits](../../README.md#credits). The foods, gulls, boss and grill are drawn for this game; the portraits are the group's own characters.
