---
title: FaifoSuite developer guide
description: Architecture and contribution guide for the FaifoSuite business application built on KetJS.
---

FaifoSuite is the reference business application built on KetJS. It is both a runnable suite and a set
of composable modules: domain behavior, backend screens, channel APIs, themes, and cross-domain
integrations all use the same public contracts available to a third-party module.

This guide is for developers changing FaifoSuite or building modules that run beside it. It documents
source boundaries and engineering conventions, not how an operator configures an ERP.

:::caution[Development status]
FaifoSuite is in the `0.1.x` preview line. Module contracts, package exports, and data models may change
before a stable release. Treat checked-in source and tests as the authority when this guide and a
development branch disagree.
:::

## Repository map

| Path | Responsibility |
| --- | --- |
| `packages/faifosuite/src/deployment.ts` | Packaged module composition, worker queues, sessions, and page integration. |
| `packages/faifosuite/src/modules/<name>/` | Domain model, functions, relations, jobs, reports, and messages owned by one module. |
| `packages/faifosuite/src/modules/<name>_backend/` | Trusted admin routes and screens for a domain module. |
| `packages/faifosuite/src/modules/<a>_<b>/` | Integration logic that depends on both domains without coupling either owner to the other. |
| `packages/faifosuite/src/ui/` | Server-rendered backend component kit and its stable TypeScript surface. |
| `packages/faifosuite/src/themes/` | Restricted storefront themes and their assets. |
| `apps/faifosuite/` | Repository deployment entry used by development and tests. |
| `test/` and `bench/` | Integration, HTTP end-to-end, dialect, contract, and benchmark coverage. |

## Runtime shape

```mermaid
%% File: docs/src/content/docs/faifosuite/index.md
flowchart LR
  app["createFaifosuiteDeployment()"] --> manifest["Composed KetJS manifest"]
  domain["Domain modules"] --> app
  bridge["Bridge modules"] --> app
  backend["Backend modules"] --> app
  channel["Channel API modules"] --> app
  themes["Themes"] --> app
  manifest --> database["Models and migrations"]
  manifest --> server["Functions, routes, sessions"]
  manifest --> worker["Durable jobs"]
  manifest --> ui["Backend and website rendering"]
```

`createFaifosuiteDeployment()` accepts an `OpenStore`, so a deployment may retain the exact same module graph
while selecting a datastore. The packaged default uses SQLite at `.ket/faifosuite.db`; repository
deployments can provide the PostgreSQL store. Vietnamese and `Asia/Ho_Chi_Minh` are the packaged
locale and timezone defaults, not assumptions domain code should hard-code.

## Public package boundaries

Use supported package exports instead of reaching into `src/`:

| Import | Use |
| --- | --- |
| `faifosuite` | Published modules, constants, types, Channel API helpers, and selected extension contracts. |
| `faifosuite/deployment` | `createFaifosuiteDeployment()`, `faifosuite`, and `deployments`. |
| `faifosuite/ui` | Backend UI components without depending on the backend application module. |
| `faifosuite/backend` | Backend module plus screen, route, paging, form, and component helpers. |

An internal file becoming convenient to import is not enough reason to deep-import it. Export the
smallest stable contract from the package entry point and cover that contract with a test.

## Make a FaifoSuite change in five steps

1. **Run the repository.** Use [Local development](/faifosuite/quick-start/) to build the workspace,
   start the packaged app, and select a focused test.
2. **Find the owner.** Read [Application architecture](/faifosuite/architecture/) for the layer and
   [Module development](/faifosuite/module-development/) for domain, backend, and bridge placement.
3. **Choose the delivery surface.** Use [Backend UI development](/faifosuite/backend-development/)
   for trusted staff screens or [Channel API architecture](/faifosuite/channel-api/) for external
   profiles and generated contracts.
4. **Review boundaries.** Apply [Security and data scope](/faifosuite/security-scope/) before exposing
   a route, function, model projection, company scope, or branch scope.
5. **Prove the behavior.** Follow [Testing FaifoSuite](/faifosuite/testing/) and the owning business
   guide. Add benchmark evidence only when the change makes or modifies a performance claim.

## Find the guide from the code you touched

| Change | Start here | Then verify |
| --- | --- | --- |
| App composition or bootstrap policy | [Application architecture](/faifosuite/architecture/) | [Security and data scope](/faifosuite/security-scope/) |
| Domain model, function, job, or relation | [Module development](/faifosuite/module-development/) | [Testing FaifoSuite](/faifosuite/testing/) |
| Admin route, form, screen, menu, or island | [Backend UI development](/faifosuite/backend-development/) | [Form validation](/ketjs/form-validation/) |
| Customer, website, mobile, POS, or integration endpoint | [Channel API architecture](/faifosuite/channel-api/) | [Customer API reference](/faifosuite/channel-api-reference/) |
| CRM behavior | [CRM modules](/faifosuite/crm/) | [Testing FaifoSuite](/faifosuite/testing/) |
| Manufacturing behavior | [Manufacturing](/faifosuite/manufacturing/) | [Testing FaifoSuite](/faifosuite/testing/) |
| Loyalty behavior | [Loyalty](/faifosuite/loyalty/) | [Loyalty benchmark evidence](/faifosuite/benchmarks/loyalty/) |
| Point of Sale behavior | [Point of Sale](/faifosuite/pos/) | [Channel API architecture](/faifosuite/channel-api/) |
| Accounting core | [Accounting ledger](/faifosuite/accounting/) | [Testing FaifoSuite](/faifosuite/testing/) |

## Framework prerequisites

FaifoSuite guides explain application policy and ownership. They link into KetJS when the behavior is a
framework contract. The most useful framework references are [Modules and manifest](/ketjs/modules/),
[Models and scopes](/ketjs/models/), [Functions and effects](/ketjs/functions/),
[Sessions and tenants](/ketjs/sessions-tenants/), and [Testing](/ketjs/testing/). Read those pages on
demand; changing FaifoSuite does not require reading the complete framework manual first.
