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

`npm ci` installs a pre-commit hook. `.githooks/pre-commit` runs `tools/precommit.mjs` on the staged
files: formatting, lint and terminology. What else to run before pushing is set by
[Local verification scope](AGENTS.md#local-verification-scope). To run the hook's checks on the whole
tree:

```sh
# Run from: /path/to/faifosuite
npm run precommit -- --all
```

## Branches and releases

Changes land through pull requests into `integration`, from branches named as
[AGENTS.md](AGENTS.md#working-rules) says. The branch flow is `integration` → `develop` →
`master`. Integration has no full CI; promotion and release pull requests run the broad verification
gate. [RELEASING.md](RELEASING.md) describes package checks, credentials, versioning and retrying a
partial publication.
