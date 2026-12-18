# Tasks

Publishing the release, making the package public and switching Pages on each need the owner's go-ahead.

## 1. Published image

- [x] 1.1 After redfellow/takahuone#17 is merged, name all three games in `games/roachlike/docs/releasing.md`, and verify that its checks cover creating and joining a table in each
- [x] 1.2 Publish GitHub Release `v1.0.0` from `main`, and verify that the Container image workflow passes and publishes `:v1.0.0` and `:stable`
- [x] 1.3 Make the package public, and verify that `docker pull ghcr.io/redfellow/takahuone:stable` works without a registry sign-in
- [x] 1.4 After the image can be pulled, remove the "coming soon" notice (`hosting__notice`) from the page, and verify the instructions once more

## 2. Page content

- [x] 2.1 Add `site/public/compose.yaml` for the `:stable` image, and verify in an empty folder that it starts, that a table can be created in each game on port 18890, and that data survives recreating the container
- [x] 2.2 Write `site/public/index.html` with the Finnish text for the opening, the games, the reasons, hosting and the footer, and verify it against the spec's requirements for content, terms and portraits
- [x] 2.3 Capture the screenshots, clips and posters listed in the design, and verify that clips have no audio track and stay within 2 MB each
- [x] 2.4 Add the script for playing and pausing clips and copying the compose file, and verify by hand with a keyboard and with reduced motion
- [x] 2.5 Add `site/tests/page.spec.ts` to the Playwright setup: local files all load, nothing is requested from elsewhere, no sideways scrolling at 360 pixels, reduced motion keeps clips still, and the shown compose text matches the file; verify that it passes
- [x] 2.6 Add `site` to `.dockerignore`, and verify that a built image has no `/app/site`
- [x] 2.7 Record Örkkipokka again at 60 frames per second in the Herrasmiespokeri theme, clip and phone picture, once the coaster update is in, and verify that the passing of a card looks smooth
- [x] 2.8 Record Kaamoskuume again at 60 frames per second once the painted wolves have replaced the placeholders in `main` (an interim take with the placeholders is published), and verify that the whole table fits in the picture with nothing cut off and that the torches and players stay visible

## 3. Look

- [ ] 3.1 Write a visual brief, kept outside the repository, with the page's structure, its starting points in the app's look and the list of media, and verify that the owner accepts it
- [ ] 3.2 Get `style.css` and any decoration from Codex, with fonts stored under `site/public/fonts`, and verify at 360, 768 and 1440 pixels that text is readable and the page test still passes

## 4. Publication

- [x] 4.1 Add `.github/workflows/pages.yml` that publishes `site/public` from `main`, and verify that the uploaded folder holds only the page's files
- [x] 4.2 Link to the page near the top of `README.md`, and verify the address
- [x] 4.3 Switch Pages on with GitHub Actions as its source, and verify it with `gh api repos/redfellow/takahuone/pages`
- [ ] 4.4 Run `npm run check` and `npm run test:e2e`, and verify that both pass
- [ ] 4.5 Remove the page's own branch from the triggers in `pages.yml` and from the `github-pages` environment, and verify that only `main` can publish

## Workflow follow-up

- Archive the change in the pull request that implements it.
- After the merge, open the public address on a desktop and a phone, follow its hosting instructions once, and set the repository's website field to it.
