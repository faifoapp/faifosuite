# FaifoSuite agent rules

## Design-system authority

For UI work, read and use [Faifo Design](https://github.com/ketvietlab/faifo-design/blob/develop/skills/faifo-design/SKILL.md).
It is the single repository source for component selection, typography, spacing,
surface/border levels, responsive behavior and UI verification. When invoked, it
has priority over other repository design guidance. Do not duplicate its rules here.

What this repository adds is owned by two pages; read the one that applies:

- [Screen patterns](docs/src/content/docs/faifosuite/screen-patterns.md): page pattern,
  page frame, collections, files, reading, writing, caching and the way back.
- [Design system](docs/src/content/docs/faifosuite/design-system.md): the installed
  package, ownership between it and the modules, and its APIs.

## Source and release ownership

- Product source is developed in this repository; changes go through pull requests into `integration`.
- `UPSTREAM.json` records the origin of the first import. Do not update it or export over this tree.
- Use the branch and publishing flow in [RELEASING.md](RELEASING.md); build and commit checks are in
  [CONTRIBUTING.md](CONTRIBUTING.md).
- KetJS is an npm dependency, not source owned by this workspace.

## Engineering boundaries

- Keep server/shared views render-pure; client runtimes own browser state and effects.
- Preserve domain validation, permissions, tenant isolation, native routes and forms.
- `packages/flow-ui` is public MIT JavaScript (`.mjs`) with JSDoc types. Its package
  AGENTS.md owns engineering/dependency constraints; its design compatibility contract
  is in the Faifo Design skill. The LiveDoc dependency on faifosuite is an existing
  boundary; extract the editor into its own package before removing that dependency.
- `packages/flow-client` is the public MIT imported client. Its existing `client/`
  JavaScript is syntax/lint/runtime checked, not fully TypeScript checked. Preserve
  its package AGENTS.md and EXTENSIONS.md integration boundaries.
- Before handoff, run focused checks within the local verification scope below.
  Design-specific checks live in the skill.
- Commit through the pre-commit hook (`tools/precommit.mjs`). Do not bypass it with
  `--no-verify` or an overridden `core.hooksPath`; fix the reported failure instead.

## Working rules

- Everything written into the repository or onto GitHub is in English: branch names, commit messages, pull request titles and descriptions, review comments, and issue comments. Vietnamese remains correct for product strings, user-facing copy, and the handoff documents written for a specific team; conversation with a maintainer follows whatever language they are using.
- Branch names are `<prefix>/<topic>`, with the prefix `feat`, `fix`, `chore`, `docs`, `refactor`, `test` or `release` (`release/<version>`, see [RELEASING.md](RELEASING.md)). Do not use agent-specific prefixes such as `claude/` or `codex/`.
- Develop and test in the same scope: while implementing a change, run the targeted tests for the package, module, screen, or flow being changed.
- Feature pull requests carry no CI apart from `permission coverage` (into `develop`). What to run before pushing is set by [Local verification scope](#local-verification-scope); list the commands and results in the pull request description, and re-run them after review changes or a rebase.
- The HTTP and unit suite (`test/*.test.ts`) runs in CI on the promotion pull request from `integration` into `develop` and on the release pull request into `master`, and gates the merge. The browser suites (`test/browser/`, `e2e/`, the `tools/*-browser-e2e.ts` runners) are not a merge gate while the product settles: `browser.yml` runs them every four hours on `integration` and `develop` when the head moved; read its result before merging. A test that drives a browser goes in `test/browser/`, never `test/`; `test/ci-test-groups.test.ts` fails a gate test that starts one. A Playwright module under `e2e/<module>/` also needs its line in the `playwright` matrix of `browser.yml` (the same test compares the two), and its specs wait for `globalThis.__ketNavigation` after navigating, not for `load`; see `e2e/README.md`.
- Every style change must be verified in a real browser at desktop and mobile widths for every affected locale and screen state. Check horizontal gaps between adjacent controls, vertical spacing at header/tab/body boundaries, identical body padding across sibling tabs, overflow, and that hidden or empty elements occupy zero layout space. Record or update visual evidence before considering the style work complete.
- Every behavior, public contract, configuration, workflow, or architecture change must update the corresponding documentation in the same change. Use the documentation index below to find the owning page; update every affected page when a change crosses boundaries.
- All new or updated documentation pages belong under `docs/src/content/docs/`; never add documentation Markdown at the root of `docs/`. `docs/README.md` is reserved for maintaining the docs application, and existing root-level Markdown is legacy material to migrate into the content collection rather than extend.
- Every fenced code block in the documentation must begin with a language-valid location comment. Use `// File: path` for TypeScript, JavaScript, TSX, and JSONC; `# Run from: path` for shell commands; `%% File: path` for Mermaid; `{% comment %} File: path {% endcomment %}` for Liquid/KTL; `<!-- File: path -->` for Markdown and HTML; and `# File: path` for text, HTTP, and other plain examples. Use a concrete repository or example-project path, not a vague label. Run `npm --prefix docs run check:snippets` before handoff.

## Local verification scope

- Before pushing, run the commit checks of `.githooks/pre-commit` (the hook does this on every
  commit) and the tests related to what you changed, including its live-Postgres tests when it
  has them. The `verify.yml` quality contracts are gated by CI; run one locally when your change
  touches what it checks, such as `npm --prefix docs run check:snippets` for documentation or the
  types check for TypeScript.
- Before running local verification, identify the deployment being worked on from the task and its application composition. For consumer work in Két Việt, use that consumer deployment as the boundary in both repositories. A feature/module name or a CI test group is not itself a deployment. Use established task context; if the deployment is still ambiguous, ask before running deployment-dependent tests.
- Run only focused tests for the changed behaviour and its directly affected dependencies within that deployment. Do not run other deployments' suites merely because they share the repository, an image, a dependency, or an aggregate test script.
- Inspect scripts before invoking them. Do not run repository-wide `npm test`, `npm run check`, `npm run verify`, all-group test commands, or CI full-suite workflows locally by default. `test:group` is appropriate only when the whole group fits the task's deployment scope; otherwise select explicit test files. Do not fall back to a full suite when a scoped command is missing.
- Scope compilation, type checks, lint, and browser verification to the same work where supported. If a tool requires a broader build or check, report that limitation and distinguish it from running tests; do not silently expand local verification to unrelated deployments.
- For shared runtime/design-system changes, run focused producer contract tests and the affected behaviour in the current deployment. Keep the design inventory/governance checks in the skill when their public contract changes; they do not authorize full runtime regression. Cross-deployment regression belongs to the develop gate unless the user explicitly requests broader local verification.
- Documentation-only changes need a diff/content check and `check:snippets`, not a runtime test suite. Once the scoped checks pass, do not broaden or repeat them without a new change or a specific unresolved failure in scope.
- Report the deployment, commands/checks run, results, and anything not verified. A local scoped pass is not a full-suite pass. Out-of-scope failures must be reported without turning this task into unrelated repairs.
- Preserve the existing branch policy: integration has no CI, except that a push changing `browser.yml` runs the browser lane, which gates nothing; promotion to develop owns the broad verification gate. That gate is the HTTP and unit suite; browser suites run on the schedule in `browser.yml` and are not a merge gate. Do not move that gate into local work or change CI to compensate for scoped local testing.
- These local verification rules apply to work spanning both KétJS and Két Việt; keep the same deployment boundary across repositories. A broader local run requires an explicit user request.

## Mandatory FaifoSuite handler and screen organization

- Read `docs/src/content/docs/faifosuite/module-development.md` before changing a FaifoSuite function, and `docs/src/content/docs/faifosuite/backend-development.md` before changing a routed screen or its route.
- Public module source lives directly in `packages/faifosuite/src/modules/<module>/`. Private deployments may use `apps/faifosuite/modules/<module>/src/`. Paths such as `functions/` and `screens/` are relative to that source root; preserve each repository's build layout and entry points.
- Any edit to an existing module `functions.ts` must refactor that entire file in the same change: split named handlers and descriptors by capability into `functions/*.ts`, assemble at `functions/index.ts`, and detect duplicate keys before merging groups. Remove forwarding-only `operations.ts` layers; move genuine shared logic into specifically named policies, queries, or domain services. Do not leave the remaining monolithic registry for another agent or create a new `functions.ts` registry.
- Preserve function keys, every descriptor field, permission coverage, transactions, and public exports. Update imports and source-based audits for moved files without weakening their assertions.
- A public module declares its permissions in `packages/faifosuite/src/permission-catalogue/<module>.ts`; change only that file when its functions change. `permission-catalogue.ts` only imports and lists the module files, so it changes when a module joins or leaves: a new module adds its file, one import and one `sources` entry. Do not add entries inline there; `test/faifosuite-permission-catalogue.test.ts` rejects them and unlisted files. See [Permission declarations](docs/src/content/docs/faifosuite/module-development.md#permission-declarations).
- Do not call another handler directly for internal code reuse. The narrow exception is an explicitly documented, publicly exported function spec for composition within one transaction, such as `pricingFunctionSpecs.priceFor` or `accountFunctionSpecs.quoteLine`. Consumers must preserve its input/output contract, declare all effects, and use the caller's authorized context and scope. User-facing routes still use `ctx.call()`. Replacing this extension contract requires a compatible public service and a released version before private consumers migrate.
- When editing a routed business screen or its route, move the complete affected screen into its own `screens/<screen>/` directory and write its composition in JSX. This applies regardless of the current name, including `screen.ts`, `screen.tsx`, `screens.ts`, `screens.tsx`, `routes.ts`, and `routes.tsx`. Route files contain only declarations/adapters, never JSX, view builders, or screen-specific rendering logic; `screens/index.ts` only exports.
- Shared response/frame helpers such as `modules/backend/screen.ts` are infrastructure, not legacy business screens. Keep using them for locale, session/frame context, and document/fragment responses. API/webhook handlers and public website theme pipelines are not routed business screens; do not add an admin shell to a portal or kiosk while organizing its JSX components.

## Documentation index

| Change area | Documentation owner |
| --- | --- |
| Repository overview, onboarding links, and top-level developer commands | `README.md`, `CONTRIBUTING.md` |
| Documentation application, Starlight navigation, local docs workflow | `docs/README.md`, `docs/astro.config.mjs`, `docs/src/content/docs/getting-started.md` |
| Documentation landing page and guide discovery | `docs/src/content/docs/index.mdx` |
| Repository boundary and documentation architecture | `docs/src/content/docs/foundation/app-boundary.md`, `docs/src/content/docs/architecture/index.md` |
| KetJS overview, package selection, and first application | `docs/src/content/docs/ketjs/{index,quick-start}.md` |
| Workspaces, application composition, lifecycle, modules, discovery | `docs/src/content/docs/ketjs/{workspaces,app-lifecycle,modules,module-discovery}.md` |
| Models, scopes, queries, changesets, functions, effects, migrations | `docs/src/content/docs/ketjs/{models,data,functions,migrations}.md` |
| HTTP, OpenAPI, sessions, tenants, jobs, storage, transports, streams | `docs/src/content/docs/ketjs/{http,openapi,sessions-tenants,jobs,integrations}.md` |
| Operational logging, log drivers, event catalogue, redaction | `docs/src/content/docs/ketjs/logging.md` |
| Forms, rendering, islands, themes, menus, localization, reports | `docs/src/content/docs/ketjs/{form-validation,rendering,themes,menus-i18n,reports}.md` |
| Testing, CLI, configuration, deployment, releases, public API | `docs/src/content/docs/ketjs/{testing,cli-config,deployment,releasing,api}.md` |
| FaifoSuite overview, first application, composition, module ownership | `docs/src/content/docs/faifosuite/{index,quick-start,architecture,module-development}.md` |
| FaifoSuite backend UI, security, data scope, testing | `docs/src/content/docs/faifosuite/{screen-patterns,backend-development,security-scope,testing}.md` |
| FaifoSuite Channel API and generated customer contract | `docs/src/content/docs/faifosuite/channel-api.md`, `docs/src/content/docs/faifosuite/channel-api-reference.mdx` |
| FaifoSuite identity and organization modules | `docs/src/content/docs/faifosuite/{address,partner,company-branch,authentication-users,oauth-oidc}.md` |
| FaifoSuite CRM, loyalty, and accounting behavior | `docs/src/content/docs/faifosuite/{crm,loyalty,accounting,accounting-tt99}.md` |
| FaifoSuite Website, publication, and the public SEO projection | `docs/src/content/docs/faifosuite/website.md` |
| Cross-cutting architecture decisions and unresolved design questions | `docs/src/content/docs/architecture/{decisions,open-questions}.md` |
| Operations and benchmark policy | `docs/src/content/docs/operations/{index,benchmarks}.md`, `docs/src/content/docs/faifosuite/benchmarks/` |
| Team-specific integration contracts | `docs/src/content/docs/handoffs/` |
