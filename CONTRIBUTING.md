# Contributing to FaifoSuite

FaifoSuite is developed in this repository, which also owns its release gates and npm publication.
`UPSTREAM.json` records where the first import came from. KetJS is installed from npm; framework
source and framework releases stay in [its repository](https://github.com/ketvietlab/ketjs).

## Build the workspace

```sh
# Run from: /path/to/faifosuite
npm ci
npm run build
```

The build emits package artifacts into `packages/*/dist`. Local tests are scoped to the affected
behavior and deployment; see [AGENTS.md](AGENTS.md). Building the workspace is not a full-suite test
pass.

## Commit checks

`npm ci` installs a pre-commit hook. It runs `tools/precommit.mjs` on the staged files: formatting,
lint and terminology on every commit, and the design-system inventory and governance audits when a
change touches what they read. The development source in Két Việt runs the same file, so a tree it
accepts passes this repository's hook too. To check the whole tree the way CI does:

```sh
# Run from: /path/to/faifosuite
npm run precommit -- --all
```

## Branches and releases

Changes land through pull requests into `integration`. The branch flow is `integration` → `develop` →
`master`. Integration has no full CI; promotion and release pull requests run the broad verification
gate. [RELEASING.md](RELEASING.md) describes package checks, credentials, versioning and retrying a
partial publication.
