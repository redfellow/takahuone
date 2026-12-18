## Context

The page in `site/public` works and is published from `main` with an interim stylesheet. A first, unfinished attempt by Codex regrouped each game's section into an introduction and a media block.

## Goals / Non-Goals

**Goals:** a final look that fits the games, made by Codex from a brief.

**Non-Goals:** new text, media or behaviour.

## Decisions

### Codex makes the look

A visual brief, kept outside the public repository, describes the page for Codex, which writes `style.css` and any decoration. The brief starts from the app's front page and the backdrop in `apps/web/public/art`, lets each game's section take on that game's colours, and lists each picture's game, moment and size. Class names follow BEM. On a desktop the clip and the phone picture stay equally high side by side.

## Risks / Trade-offs

- [Decoration makes the page heavy] → Keep it under about 150 KB in all.
