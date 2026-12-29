---
title: Screen patterns
description: The one standard for choosing a FaifoSuite screen's pattern, naming its files, reading, writing, caching and leading back from it.
---

Start here when you add or change a screen. This page owns five rules: which pattern a screen uses,
what its page frame and collections hold, how its files are named, how it reads, writes and caches, and
how it leads back. The other guides
explain one part in depth and do not restate these rules; where one disagrees, this page is right and
the other needs fixing.

Paths in the tables are relative to these roots:

- `S/` is `faifosuite/packages/faifosuite/src/modules/`.
- `U/` is `faifosuite/packages/faifosuite/src/ui/`.

## Choose the pattern

| Screen | Pattern | Reference | Breadcrumb |
| --- | --- | --- | --- |
| Business list: orders, invoices, people | `ListPage` composed in the screen's `shell.tsx`, with `rowListIslands` in its controls, body and footer | `S/sale_backend/screens/orders/` | None |
| Short catalogue edited in a modal: tags, teams | `ListPage` with a paged collection store, and `createRecordModal` | `S/sale_backend/screens/tags/` on `S/sale_backend/screens/shared/` | None |
| Large list with saved filters, bulk edit, cards and export | `ListPage` with its own thin store on the list core | `S/product_backend/screens/list/` | None |
| Record page: order, partner, product | `RecordPage` through `createRecordPage` | `S/sale_backend/screens/order/`; a closed form: `S/product_backend/screens/variant/` | None; one way back |
| Create page or wizard | `RecordPage` | `S/crm_backend/screens/import-wizard/` | None; Back in the header actions |
| Dashboard or overview | `WorkspacePage` with `screenIsland` | `S/sale_backend/screens/overview/` | None |
| Report that groups and compares | `WorkspacePage` with `screenIsland` | `S/sale_backend/screens/analysis/` | None |
| Settings directory | `WorkspacePage` with `SettingsDirectory` | `S/backend/screens/settings/` | None |
| Settings of one module | `RecordPage` through `createRecordPage` | `S/purchase_backend/screens/configuration/` | None; one way back |
| Board, roster or calendar | `WorkspacePage`, `layout="canvas"` when it scrolls sideways | `S/crm_backend/sales/pipeline/`, `S/hr_backend/screens/roster/` | None |
| Room plan | `WorkspacePage` `layout="canvas"`, `PeekLayout` and the Faifo Design timeline board | `S/hospitality_core/screens/tape-chart.tsx`, `S/hospitality_core/plan/room-plan.tsx` | None |
| POS administration: registers, sessions, orders | The list, record and dashboard rows above | `S/pos_backend/screens/sessions/`, `S/pos_backend/screens/session/`, `S/pos_backend/screens/overview/` | None; one way back on a record |
| POS operations, kitchen display, floor editor | `WorkspacePage` | No screen in this repository yet | None |
| KétChat inbox | `FullScreenPage`: the list and the thread scroll, the document does not | No screen in this repository yet | None |
| Softphone | No page: one `Dock` in the shell's `DockRegion`, kept while the reader moves between screens | No screen in this repository yet | None |

- `ListPage`, `RecordPage` and `WorkspacePage` are the only patterns for an administration page.
  `FullScreenPage` is for a conversation workspace like KétChat. `FormPage`, `DashboardPage` and
  `BoardPage` are old adapters: Flow's board and Calendar still use one, a new screen does not.
- A screen that fits no row (a room plan, a softphone, an inbox) keeps its own body and its own live
  state. It still follows the rules below for files, permissions, forms and company scope.
- The POS modules here are for administration. The selling screen runs on the POS device through
  `/api/pos/v1`, and is not a FaifoSuite page.

- `Framed` is deprecated and does not appear in production screen code.

## Page frame and collections

- A screen uses the FaifoSuite page boundary, so navigation and organisation context come from
  `Frame`. The shell location band owns company context; an operational page renders no breadcrumb
  and no page context band.
- Every operational page renders one identity header. Disable the shell topbar when the page owns
  that identity; never render a second page title.
- Record context belongs in one aside, not repeated in the shell rail.
- A table navigates through its rows, with one keyboard link per record and no row action buttons.
  Selection is separate from navigation, and bulk commands are collection controls outside the table.
- Collection controls sit in `ListChrome` above the body. Where the pager goes depends on how the
  list is built. A list of client islands ([Choose the list engine](#choose-the-list-engine)) draws it
  as the `pager` of a `ListChrome` in its footer island, passed to `ListPage.footer`, as
  `rowListIslands` does. A list without islands puts `pager` in the `ListChrome` above the body and
  adds no pagination panel below the table. Either way, prefer the visible record range with previous
  and next.

### Choose the list engine

Every list stands on `U/client/list-core.ts`. It reads the query in force, drops the read it replaces,
keeps recent answers, follows the working company and holds stale rows. No screen does any of that itself.

| Use | When |
| --- | --- |
| `rowListIslands` (`U/row-list-islands.ts`; the islands are in `U/client/row-list-island.tsx`) | The default for a new list. The screen supplies columns, a search spec and one read. |
| `createPagedCollectionStore` (`U/client/paged-collection-store.ts`) | A short catalogue edited in a modal, whose module draws its own table and facet. Its read answers one page; the server may read the whole short list and filter it there, as `S/sale_backend/screens/tags/read.ts` does. In Sales, start from `S/sale_backend/screens/shared/catalog-list.tsx`. |
| A thin store on `createListCore` | Only when neither can hold the screen's state. Today: `S/product_backend/screens/list/store.ts` and `S/crm_backend/list/store.ts`. |

The mocks in `design/shared/` keep their own copies of `list-book.mjs` and `collection-book.mjs`. Those
files are not a reference for an application screen.

## Name the files

One screen is one directory, `screens/<screen>/`. Add a file only when the screen has that concern. The
same concern has the same name in every screen.

| File | Holds | Runs |
| --- | --- | --- |
| `routes.ts` | The route table: permission check, then the shell. No JSX | Server |
| `page-route.ts` | The page's own route when `routes.ts` also declares reads and commands | Server |
| `register.ts` | What the module registers for the screen: menus, routes, islands, words | Server |
| `read.ts` | The list's or dashboard's read: permissions, calls, one answer | Server |
| `context.ts` | The one read of a record page or modal: record, choices, permissions, words | Server |
| `shell.tsx` | The document: page pattern, title, islands in their loading state, guide | Both, when the client opens the page |
| `page.tsx` | A record page's bundle entry: the `RecordDefinition` and `createRecordPage` | Client |
| `view.tsx` | A dashboard's or report's bundle entry: `screenIsland` | Client |
| `form.ts` | The form schema and the mapping from the form to the command's input | Both |
| `commands.ts` | What each command of a record sends | Client |
| `columns.ts`, `bar.ts`, `query.ts` | A list's columns, its search bar, its address to query and back | Both |
| `islands.ts` | The declarations that bind the bundles to the shell | Both |
| `paths.ts`, `types.ts` | Addresses and kinds; the types of the answer and the props | Both |
| `words.ts`, `help-content.ts` | VI and EN messages; the guide's Markdown in both languages | Both |
| `components/` | Everything only this screen draws: `list.tsx`, `modal.tsx`, `actions.tsx`, `help.tsx`, one card or dialog per file | Both |

- `list.tsx` and `modal.tsx` are bundle entries too. Older groups keep them, or their help, beside
  `routes.ts`; a new screen puts them in `components/`, and an old one moves when it is next reworked.
- A file marked Client or Both imports nothing server-only: no `ctx`, no `node:*`, no database.
- What two screens of a module share goes in `screens/shared/` or a sibling named after the subject,
  such as `screens/period/`. A screen imports nothing from another screen's directory, and a moved file
  leaves no re-export behind.
- **Bundles** are declared in the module's `clients.ts`, by file name and source, like
  `S/sale_backend/clients.ts`. The build scripts read that file; they are not edited for a new screen.
- **Client pages** are declared in the module's `client-pages.ts` and load after the page the reader
  opened (`U/client/later-pages.ts`). A module whose client pages include an address that answers a file
  also lists that address in `client-downloads.ts`, like `S/crm_backend/client-downloads.ts`. The build
  fails without it.

## Read, write, form and cache

**Read**

- The server checks the permission, then renders the frame, the title and a loading state. The client
  reads the data. The answer carries only what the viewer may see.
- The URL holds the query, the tab and the open record. A list, a record page and a dashboard each have
  one read; a view fetches nothing.
- State belongs to the mounted island: a KetJS Store for what the reader does, a Mirror for what the
  server answered. No module-level variable holds a query, a record or an answer.
- After a save, `faifo:records-changed` names the kind. A list or dashboard that counts it reads again and
  calls `preventDefault()`, so the shell does not read a second time.

**Write and form**

- A closed form declares its schema once in `form.ts` with `defineFormSchema`. The client command names
  it, and the server function applies the same rule again.
- A record page or modal saves through the `commands` of its `RecordDefinition`. A form outside the
  record runtime uses `U/client/write-form.ts`. A server-drawn form uses `RecordForm` with `inPlace`
  (`U/client/form-in-place.ts`). Do not write another submit.
- A refused save keeps what was typed and marks the field. A write whose answer never came is sent again
  only under the same request id. A record changed by someone else is refused with its revision.

**Cache**

- A new screen starts with no cache of its own. The list core keeps the last 20 answers of a mounted list
  and forgets them when the working company changes; the record runtime keeps the contexts it read
  while the page or modal is mounted.
- To show a record or list before the server answers, use `U/client/scoped-cache.ts`, as
  `S/sale_backend/screens/order/cache.ts` does. It shows and stores nothing until the server has confirmed
  the session, company, branch and permission for that read.
- Do not write to `localStorage`, `sessionStorage` or IndexedDB from a screen. A conversation workspace
  that keeps its own projections on the same encrypted app cache is not a pattern to copy.

## Lead back

The shell says where the reader is, so no FaifoSuite page draws a breadcrumb. Applied to each kind of
screen:

- Lists, dashboards, settings directories, boards, room plans, POS workspaces, KétChat and the softphone
  have a title and no way back.
- A record page has exactly one way back, to the list as the reader left it (search, company, branch and
  row). A new page gives the record runtime a `trail` of one linked step, which it draws as one button:
  `S/partner_backend/client-pages.ts`. Existing pages with a "Về danh sách" or Back action in the
  header, such as `S/sale_backend/screens/order/components/actions.tsx`, already comply. A page never has
  both.
- A screen does not call `Breadcrumbs`, `pageContext` or `pageTrailFromFrame`.
- The one exception is a hierarchy the reader builds, where the steps are records and not menu entries:
  the page tree in Flow.

### Screens that still draw a breadcrumb

Checked at `3bf5d16b2`. Remove a row when its screen is fixed.

Drawn by the screen itself:

| File | What it draws | Change to |
| --- | --- | --- |
| `S/sale_backend/screens/catalogue/shell.tsx` | Menu steps, beside a Back link | The Back link alone |
| `S/user_backend/routes.ts` | Menu steps, then the person, built for the runtime | One linked step |
| `S/flow_backend/screens/epic-detail.tsx` | The project, then the epic | One button to the project |
| `S/flow_backend/screens/page-detail.tsx` | The page tree | Keep: the exception above |

Drawn by the record runtime from a `trail` of two steps. Drop the last step, which repeats the title:

| File | Note |
| --- | --- |
| `S/product_backend/client-pages.ts` | Also `screens/template/routes.ts` and `screens/variant/routes.ts` in the same module |
| `S/pricing_backend/screens/pricelist/page-route.ts` | |
| `S/purchase_backend/order-navigation.ts` | `purchaseTrail`, for orders, vendor prices and configuration. The order page also has a Back action in `screens/order/page.tsx`; keep one |
| `S/stock_backend/client-pages.ts` | The forecast page |

## Read next

- [List pages and record modals](/faifosuite/list-and-record-modal/): the short catalogue in detail.
- [Record modals and record pages](/faifosuite/record-modal/): the record runtime.
- [Dashboards and analytical lists](/faifosuite/dashboards-and-analytical-lists/): figures, periods, drill-down.
- [Design system](/faifosuite/design-system/): components, tokens and the row-list contract.
