# Design

## Context

See proposal.md for motivation and the spec for behaviour. What shapes the approach:

- The repository is public, but GitHub Pages is off, and there are no releases and no published package.
- `container.yml` already publishes `:vX.Y.Z` and `:stable` for a GitHub Release whose commit is on `main`. It builds amd64 only.
- `package.json` is at 1.0.0, and the release guide requires the release tag to match it.
- `compose.yaml` builds from source, so a person without the repository cannot use it.
- Kaamoskuume is in draft pull request redfellow/takahuone#17.

## Goals / Non-Goals

**Goals:**
- The page can be changed without touching or building the app.
- The instructions on the page are the file people actually run.

**Non-Goals:**
- Sharing components with the app.
- Automatic screenshots or clips.

## Decisions

### Plain HTML and CSS in `site/`

`site/public` is exactly what gets published: `index.html`, `style.css`, a small script for the clips and the copy button, `compose.yaml`, `fonts` and `media`. The page works without the script, apart from copying and automatic playback. All addresses are relative, because the page lives under `/takahuone/`. `site/tests` holds the browser test.

*Alternative:* a Vite page that reuses the app's React components. Rejected because one static page would then need a build, and changes in the app could break it.

### The media are copies

Screenshots and clips are captured from a local server with Playwright and kept in `site/public/media`. Screenshots are WebP. Clips are H.264 MP4 without an audio track, 5–10 seconds and at most 2 MB each, with a WebP poster. Clips load only when they come near the screen. Their moments:

| Game | Clip |
| --- | --- |
| Vielä yhdet | A dice throw, a pairing and a pint moving up |
| Örkkipokka | A card passed with a claim, then revealed |
| Kaamoskuume | The torches run out and the wolves come |

*Alternative:* point at the existing files under `games/*/docs`. Rejected because Pages publishes one folder, and those files change for other reasons.

### A compose file of its own

`site/public/compose.yaml` is a short standalone file: the `:stable` image, port 18890, a named volume for `/data` and a restart policy. The page shows its content, and the test checks that the two are the same. A person downloads it or copies the text, then runs `docker compose up -d`. Updating is `docker compose pull` and the same command again.

*Alternative:* a pinned version. Rejected because the page would need a change for every release; `:stable` moves only when a release is published.

### Release `v1.0.0`

The tag follows the version already in `package.json`. The release is made from `main` after Kaamoskuume is merged, so the image has all three games. A new GHCR package may start private, in which case the owner makes it public in its settings on GitHub.

### Publishing with a GitHub Actions workflow

`pages.yml` uploads `site/public` when it changes on `main`, and can be started by hand. Pages uses "GitHub Actions" as its source. Pages is switched on and the image is public before the page's pull request is merged, so merging is the moment of publication.

*Alternative:* a `gh-pages` branch. Rejected because it would hold a second copy of the page.

### Codex makes the look

The text, structure and media come first, in working but unstyled HTML. A visual brief, kept outside the public repository, then describes the page for Codex, which writes `style.css` and any decoration. The brief starts from the app's front page and the backdrop in `apps/web/public/art`, and lets each game's section take on that game's colours. Class names follow BEM.

## Risks / Trade-offs

- [The image is amd64 only, and many home servers are ARM] → The page says so before the commands.
- [Media grow old as the games change] → The brief lists each picture's game, moment and size, so a single one can be captured again.
- [The instructions stop at the host's own network] → Deliberate. The page does not claim that the link works elsewhere.
- [Video makes the page heavy on phones] → Size limits, posters and late loading.

## Early publication

The owner chose to share the page before the release. Until the steps below are done, the page is published from its own branch, has an interim look instead of Codex's, and says above the hosting instructions that they do not work yet.

## Migration Plan

1. Merge redfellow/takahuone#17.
2. Publish release `v1.0.0` and check that the image can be pulled without signing in.
3. Switch Pages on, with GitHub Actions as its source.
4. Merge the page's pull request, which publishes it.

To roll back, switch Pages off or revert the page's commit. The app is not affected.
