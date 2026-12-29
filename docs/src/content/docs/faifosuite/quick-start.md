---
title: Local development
description: Run, inspect, and test FaifoSuite from the monorepo or a standalone extension workspace.
---

FaifoSuite 0.4.0 requires Node.js 24.x (24.24.0 or later) or Node.js 26.15.0 or later and uses ESM.
Suite modules use the same public KetJS and KetJS View package boundaries available to third-party modules.

## Work in the monorepo

Clone the repository, switch to the development branch, and install the locked dependencies:

```bash
# Run from: /path/to/projects
git clone https://github.com/faifoapp/faifosuite.git
cd faifosuite
git switch integration
npm ci
npm run build
```

Start the composed repository application with file watching:

```bash
# Run from: /path/to/faifosuite
npm run dev
```

The workspace entry is `ket.workspace.ts`; it exports the `faifosuite` development deployment, which composes
every public module. Development serves on `127.0.0.1:3000` unless `HOST` or `PORT` overrides it. The
packaged SQLite default is `.ket/faifosuite.db`.

Run a focused test after the first build:

```bash
# Run from: /path/to/faifosuite
npm run test:one -- test/partner-e2e.test.ts
```

See [Testing FaifoSuite](/faifosuite/testing/) before running the full verification suite.

## Inspect the packaged deployment

FaifoSuite ships three products, cut the way Két Việt's own deployments are: each has its own modules,
datastore and job roles, so one can be released or stopped without the others.

| Deployment | For | SQLite default |
| --- | --- | --- |
| `commerce` | Selling, the counter, purchasing, stock, manufacturing and accounting | `.ket/commerce.db` |
| `hospitality` | Reservations, stays, housekeeping, folios and night audit | `.ket/hospitality.db` |
| `office` | CRM, projects, purchasing and accounting for a services back office | `.ket/office.db` |
| `faifosuite` (`dev`) | Every public module in one process; development and tests, never a product | `.ket/faifosuite.db` |

```ts
// File: ket.workspace.ts
import { commerce, createCommerceDeployment, faifosuite } from 'faifosuite/deployment'
```

Use the exported deployment when the packaged SQLite policy is correct, or its `create…Deployment(openStore)`
factory when a deployment supplies another KetJS datastore while keeping the product's module graph,
roles, sessions, queues and pages. `faifosuite serve --deployment NAME` serves one of them (`commerce` by
default). Before it listens it applies that product's role templates, so a new install already has
roles to assign and a changed template is brought up to date.

## Create an extension workspace

To test FaifoSuite as a package consumer rather than modify the monorepo, scaffold a standalone app:

```bash
# Run from: /path/to/projects
npx -y faifosuite@latest new my_suite --deployment commerce
cd my_suite
npm install
npm run dev
```

A generated app is one product: its workspace imports that deployment from `faifosuite/deployment`
and its scripts pass the same `--deployment`, so `ket` and `faifosuite serve` reach the same database. It
deliberately does not copy the module list. Add private modules by creating your own deployment composition
instead of editing generated package code.

For local-only inspection, open `http://127.0.0.1:3000/login` and sign in with `admin` / `admin`.

The generated `dev` script explicitly runs `faifosuite serve --deployment <product> --dev-admin`. On an empty SQLite database,
this creates the development company and the `admin` superuser. Repeated starts are idempotent. The
password is intentionally insecure: keep the server on its default loopback host, do not share the
database, and never expose this development credential to another machine.

Add `--demo-data` (`faifosuite serve --dev-admin --demo-data`, or just `--demo-data` on its own — it implies
`--dev-admin`) to also seed a demo dataset once the admin account exists: partners, a product catalog,
CRM leads and opportunities, warehouses, sales and purchase orders, and a few extra staff logins, so the
suite has something real to click through instead of every list being empty. Also idempotent — it seeds
once and leaves the dataset alone on later starts.

## Provision an administrator

`npm start` runs `faifosuite serve` and never creates `admin` / `admin`. To initialize a blank database
with a strong credential, run the `provision` script of a generated application (not of the monorepo)
and pipe the payload through standard input, so the password does not appear in the process list.
Run it before the first `npm run dev`, while the database is still empty:

```bash
# Run from: /path/to/projects/my_suite
npm run provision <<'JSON'
{
  "companyName": "Example Company",
  "companyCode": "EXAMPLE",
  "currency": "VND",
  "adminLogin": "admin@example.com",
  "adminName": "Administrator",
  "adminEmail": "admin@example.com",
  "adminPassword": "replace-with-a-strong-password"
}
JSON
```

Then set `KET_SECRET` to one stable random value and run `npm start`.

Provisioning succeeds only while both the company and user tables are empty. The normal password policy
still applies; the short `admin` password is accepted only through the explicit local development
bootstrap path. This distinction matters in CLI and deployment tests: `--dev-admin` is an explicit
development capability, not a fallback when production provisioning fails.

## Common commands

| Command | Developer use |
| --- | --- |
| `npm run build` | Emit `.build/`, package `dist/`, declarations, and non-code assets. |
| `npm run dev` | Watch source and serve the repository workspace. |
| `npm run check` | Type-check the authored workspace. |
| `npm run test:one -- test/name.test.ts` | Run targeted emitted tests after a build. |
| `npm run verify` | Run formatting, lint, audits, build, type checks, and all tests before handoff. |
| `npm run bench:<area>` | Run a named business benchmark after correctness tests pass. |

Read [Application architecture](/faifosuite/architecture/) next; then use
[Module development](/faifosuite/module-development/) before adding code to the deployment composition.
