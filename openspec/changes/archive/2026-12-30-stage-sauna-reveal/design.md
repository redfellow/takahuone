# Design

## Context

See proposal.md for motivation. The server resolves a challenge at once, so a new view already holds the verdict, the drawn cards, the points and the next turn.

## Goals / Non-Goals

**Goals:** suspense for everyone at the table, and one place to look at.

**Non-Goals:** a server that waits for animations.

## Decisions

### The browser keeps the earlier view while the card turns

When a view brings a new challenge, the table goes on showing hands, points and firewood from the view before it for 1.05 seconds. The turn call, the lesson about a turn, the choices of a claim and the room's news line wait as well. The server knows nothing of this. The alternative, sending the verdict later, would need a new state in the rules and in saved matches.

For the challenge that ends a match the earlier view stays for 3.4 seconds, so that the verdict is seen before the standings.

With reduced motion nothing is held back.

### One constant for picture and sound

The moment when the card has turned is one number in the sound module, and the style sheet gets it from the table. The card, the verdict and the sound cannot drift apart.

### The claim is drawn as a card

The claimed card and the real one stand side by side with labels, and only the doubted trait is ringed. This shows without reading why a lie about the scent goes unpunished when the number was doubted.

### No minimum time for the verdict

The verdict used to stay for five seconds even over a new claim. Now it gives way as soon as somebody plays, because the new claim can be doubted at once. Computer players already wait 4.5 seconds after a challenge, and one line tells what the card was.

### Phones

The stove leaves the reveal on a phone, where the two cards need its room. The buttons and the countdown go under the claim across the whole width.

## Risks / Trade-offs

- The loser cannot start the next pile during the first second → the pause is shorter than it takes to choose a card.
- The news line is hidden from sight but still read aloud by a screen reader, which gets the verdict from the reveal at the same moment anyway.
