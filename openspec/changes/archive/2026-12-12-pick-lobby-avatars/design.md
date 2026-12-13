# Design

## Context

The server already stores each player's portrait and colour on their room member record. A room can seat up to six players and has eight portraits.

## Goals / Non-Goals

Allow players to personalise their coaster while keeping each seated portrait distinct and preserving saved room data.

## Decisions

The server sends the authenticated player's available choices with the lobby snapshot. It validates the same choices inside the existing revisioned command before changing the stored portrait. The current assigned portrait stays available to its owner. A spectator releases their claim and receives a free portrait if theirs was taken before they sit again.

Coasters print the head from the card paintings in `coasters/portraits/`, cropped per gentleman, instead of the earlier pixel icons, which are removed. The gentlemen's names are not shown: a picker choice is announced as "Hahmo 1" to "Hahmo 8", and a coaster is labelled with its player's name where it has a label at all.

## Risks / Trade-offs

Two players can see the same portrait as free. A stale selection follows the existing stale-revision response and the lobby refreshes its choices.
