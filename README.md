# FaifoSuite

Public business modules, Faifo Design, and product tools built on
[KetJS](https://github.com/ketvietlab/ketjs). KetJS is installed from npm;
framework source and framework releases remain in that repository.

| Package | Purpose |
| --- | --- |
| `faifosuite` | Composable business modules and application scaffold |
| `faifo-design` | Shared components, tokens, catalogue and runtime |
| `faifosuite/website-client` | Public website client |
| `faifosuite/flow-ui` | Flow presentation components |
| `faifosuite/flow-client` | Public Flow application client |

## Requirements

- Node.js 24.x (24.24.0 or later) or Node.js 26.15.0 or later.
- SQLite (built in, the default) or PostgreSQL 17, 18 or 19. Use client tools at
  least as new as the server for your own dumps and restores.

## Create an application

```sh
# Run from: /path/to/projects
npx -y faifosuite@latest new my_suite
cd my_suite
npm install
npm run dev
```

See [the FaifoSuite quick start](docs/src/content/docs/faifosuite/quick-start.md)
for deployment selection and secure provisioning.

## Development and releases

Source development happens in `ketviet/faifosuite/`. This repository receives
committed public snapshots and owns their release gates and npm publication.
`UPSTREAM.json` identifies the source commit and subtree of each snapshot.
Product changes are made in the development source and exported again.

The branch flow is `integration` → `develop` → `master`. Integration has no
full CI; promotion and release pull requests run the broad verification gate.
[RELEASING.md](RELEASING.md) describes snapshot export, package checks,
credentials, versioning and retrying a partial publication.

## Build the public workspace

```sh
# Run from: /path/to/faifosuite
npm ci
npm run build
```

The build emits public package artifacts into `packages/*/dist`.
Local tests are scoped to the affected behavior and deployment; see
[AGENTS.md](AGENTS.md). Building the workspace is not a full-suite test pass.

## Commit checks

`npm ci` installs a pre-commit hook. It runs `tools/precommit.mjs` on the staged
files: formatting, lint and terminology on every commit, and the design-system
inventory and governance audits when a change touches what they read. The
development source in Két Việt runs the same file, so a tree it accepts passes
this repository's hook too. To check the whole tree the way CI does:

```sh
# Run from: /path/to/faifosuite
npm run precommit -- --all
```

## License

MIT. Individual packages retain their third-party notices.
