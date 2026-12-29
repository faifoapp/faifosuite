# Releasing FaifoSuite

FaifoSuite is developed in this repository. `UPSTREAM.json` records the source
commit, public subtree hash and version of the first import only.

## Prepare a release

1. Merge the product change into `integration`. Broad verification belongs to its
   promotion into `develop`; local work uses focused producer and deployment
   checks. Do not run unrelated deployments locally.
2. Set the version in the root manifest, the package manifests, the lockfile and
   the scaffold. Existing npm versions are immutable; changed source needs a new
   version.
3. Run focused checks for the affected package and inspect the packed artifacts.
   Commit the source, release tooling and documentation together.

## Promotion and release

- `integration` receives reviewed changes and has no automatic full CI.
- Promote `integration` into `develop`; `verify.yml` owns the broad verification gate (HTTP and unit). Read the latest `browser.yml` run on the promoted commit too; it is not a gate.
- Require the stable `verification gate` check on `develop` and `master`, plus
  `permission coverage` on `develop`. The gate rejects failed, cancelled or skipped
  test jobs when the planner selected them; an unselected group may be skipped.
  FaifoSuite runs its own product and producer tests against the npm framework;
  framework S3-provider tests and their MinIO fixture belong to the KetJS repository.
  The Suite storage benchmark's optional S3 endpoint is not part of this gate.
- Create `release/<version>` from verified `develop`, then open a release PR into
  `master`. Keep the coordinated version in that PR.
- After the release gate passes and the PR is merged, create GitHub release
  `v<version>` at that exact `master` commit. The tag must match the root version.
- `release.yml` checks that the tagged commit belongs to `master`, runs verification
  against its disposable Postgres service and runs clean-room package checks,
  then publishes with npm provenance. The publish job supplies `DATABASE_URL` so
  live-Postgres contracts do not skip because the runner has no local database.

The first release of `faifosuite` is `0.4.0`; preparing the version does not publish it.

## npm publishing setup

Create the GitHub environment `npm` and configure an `NPM_TOKEN` that can publish
the `faifosuite` package. The release workflow requests `id-token: write`
for provenance. After the initial publication, npm trusted publishing can replace
the token when configured for organization `faifoapp`, repository `faifosuite`,
workflow filename `release.yml` and environment `npm`. Trusted publishing requires
a GitHub-hosted runner and npm CLI 11.5.1 or newer; see the
[npm setup instructions](https://docs.npmjs.com/trusted-publishers/).

The `npm` environment permits the `master` branch and `v*` tags. A release is
triggered only by publishing a GitHub release or dispatching an existing tag;
pushing commits does not publish packages.

No credentials are stored in the source tree. Missing npm authorization prevents
publication; it does not prevent preparing and checking a release.

## Package checks

```sh
# Run from: /path/to/faifosuite
npm ci
npm run build
node tools/release.mjs pack
```

The build currently compiles the complete public workspace. The direct release
tool checks metadata, exports, licenses and size ceilings, installs the tarballs
in a clean consumer, imports the public entry points,
and checks the generated FaifoSuite application's CLI. This is package verification,
not a full repository regression pass. Do not substitute local `npm run verify`
or `npm run release:check` for focused development checks.

The release publishes one package, `faifosuite`. Its Website Studio client and its Flow client and
component kit are entries of it, such as `faifosuite/website-client`.

KetJS and KetJS View are npm dependencies released from their own repository. `faifosuite new`
asks for the KetJS release that `faifosuite` depends on, not the FaifoSuite version.

## Retry a partial publication

```sh
# Run from: /path/to/faifosuite
gh workflow run release.yml --ref master -f tag=v<version>
```

The release tool skips a package only when its existing npm tarball checksum
matches the current artifact. It refuses different bytes at the same version.
Keep the original tag immutable and fix any new product changes in a new version.
