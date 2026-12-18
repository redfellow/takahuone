# Proposal

## Why

Takahuone has no page that shows a friend what they would get by hosting it: the README speaks to developers, and the app itself can only be seen once it runs. There is also no published container image, so hosting starts with cloning and building the source.

## What Changes

- A public showcase page in Finnish at `https://redfellow.github.io/takahuone/`. It presents the three games with screenshots and short silent clips, says why an evening is easy to arrange, and ends with how to host Takahuone.
- Its reader is the friend who would host a game night. The text has the games' dry pub voice.
- The first published release, `v1.0.0`, with a container image anyone can pull without signing in.
- A ready compose file on the page, so hosting takes one file and one command.
- A link to the page from the README and from the repository's website field.

The page goes live only after Kaamoskuume is on `main` and the image can be pulled.

Out of scope: an ARM image, an English version, a public server to try the games on, instructions for reaching a server from outside the home, and changes to the app or the games.

## Capabilities

### New Capabilities

- `showcase-page`: what the public page shows, how its hosting instructions work, and how it behaves on phones and for people who avoid motion.

### Modified Capabilities

None.

## Impact

- `site/`: new folder with the page, its media and its browser test.
- `.github/workflows/`: a new workflow publishes the page. The container workflow stays as it is.
- `playwright.config.ts` also finds the page's test, and `.dockerignore` keeps `site/` out of the app's image.
- `README.md`: a link to the page, and the release guide names all three games.
- On GitHub: a release, a public package and Pages switched on.
- No new npm dependencies.
