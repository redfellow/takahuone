# Takahuone Release Guide

This guide applies to the shared Takahuone image, which hosts both Vielä yhdet and Roachlike. Publishing an image does not change a running deployment. Work from the repository root.

The image is `ghcr.io/redfellow/takahuone`. The [Container image workflow](../../../.github/workflows/container.yml) builds, smoke-tests and publishes it. The [deployment helper](../../../ops/deploy-image.sh) uses [the registry Compose override](../../../compose.registry.yaml) (Compose 2.24.4 or newer) to pull the selected image, recreate the container and wait for it to be healthy. If GHCR access requires authentication, configure Docker credentials on the deployment machine first; run the helper in an interactive terminal if the `pass` credential store needs a GPG passphrase. Use `--dry-run` after npm's `--` to render the selected Compose configuration without deploying.

## Development image

Updates to `development` publish `:dev` and a commit-specific `:dev-<commit-sha>` tag. For a merged revision on `main`, select **Actions → Container image → Run workflow**, choose `main`, and enable **publish** to publish those development tags. Leaving it off builds and smoke-tests without publishing.

To deploy the current development image:

```sh
npm run deploy:dev
```

## Versioned image

Update the root `package.json` version and matching `package-lock.json` through a pull request. After it lands on `main`, publish a non-prerelease GitHub Release with a matching `vMAJOR.MINOR.PATCH` tag on that commit. Wait for the **Container image** workflow to publish the version tag and update `:stable`. For example, to deploy a published `v0.1.0`:

```sh
npm run deploy:version -- 0.1.0
```

Use a published tag or digest for repeatable deployments. To deploy an exact development build, substitute the full commit SHA from the workflow run:

```sh
npm run deploy:image -- ghcr.io/redfellow/takahuone:dev-COMMIT_SHA
```

## Verify and roll back

Back up the Takahuone database before an upgrade. After deploying, check `/api/health`, load the landing page through the public route, and verify that both games can create and join tables. To roll back a Takahuone upgrade, redeploy the previous tag or digest. If the upgrade changed the database schema, stop the running container and restore a compatible backup before deploying the previous version. Writes made after that backup will not be in the restored database.

For the first switch from the old standalone Roachlike, follow the [side-by-side cutover and rollback instructions](../../../README.md#moving-from-standalone-roachlike) instead. Do not mount the standalone database in Takahuone.

The shipped [sound effects by elevenlabs.io](../SOURCES.md#sound-effects-by-elevenlabsio) are for noncommercial use only; keep that attribution with deployed copies.
