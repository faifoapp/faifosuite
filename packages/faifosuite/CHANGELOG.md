# Changelog

## Unreleased

### Breaking changes

- Components are styled by class, not by `data-ui`. Requires Faifo Design 0.9.0, whose stylesheets select `.fd-<hook>`; KetSuite's own stylesheets select `.ks-<hook>`. The rendered look is meant to stay the same. `data-ui` stays in the markup as the hook for scripts and tests.
- Markup an application writes itself with a component's `data-ui` gets no style until it also carries the class. For Faifo Design's hooks run `npx faifo-design-migrate-classes <paths>` (`--check` to list what is missing). The tool does not know KetSuite's own hooks: add `class="ks-<hook>"` to those by hand.
- A stylesheet of your own that selects `[data-ui="x"]` of these components still matches. An attribute selector weighs the same as a class selector, so the cascade decides as before: layers, then specificity, then source order. You can move to `.fd-x` or `.ks-x` without changing that weight.
- HTML saved by an earlier release, outside of what the screens render again, carries no class and shows unstyled until it is rendered or migrated again.

## 0.2.0-rc.2

### Breaking changes

- Requires KetJS 1.2.0-rc.2 and Faifo Design 0.8.2 (from 1.1.0-rc.5 and 0.7.1). An application that depends on them itself must move to the same versions. Faifo Design 0.8 ships Porto Faifo 1.1.2 fonts.
- `activityBackendWith`, `mailBackendWith` and `mailTransportBackendWith` are removed. Compose `activityBackend`, `mailBackend` and `mailTransportBackend`; the `markdownLexer` option they took has no replacement and is no longer needed.
- `hrBackendWithRosterAccessCheck` is removed. Compose `hrBackend`: the roster now always checks its read permission.
- `@ketvietlab/ketsuite/ui` no longer exports `PartnerPanel`, `PartnerFacts`, `PartnerInitials` and the `PartnerFact` type. Draw these with Faifo Design components.
- `@ketvietlab/ketsuite/user-backend` no longer exports `profileScreen` and `sessionsScreen`. Use `profilePageView`, which draws the profile and its sessions as one page.
- Editing a held accounting setting needs the version the editor read. `saveAccount`, `saveJournal`, `saveTax`, `saveDefaults` and `saveBankAccount` take `expectedRevision` (the `revision` their reads return, `0` for rows older than it); `changePeriodLock` takes the period policy's `expectedRevision` once a policy exists; `saveMatchRule` is different: an edit of a held rule sends as `version` the version it read plus 1 (a new rule may leave it out); sending the read version back with changed content is refused. A save that changes nothing still succeeds.
- Folio payments and folio invoices need the folio's `expectedVersion` from every caller.
- A bank match id sent again with other documents, amounts, date or difference is refused instead of answered as already done.
- A write from a page drawn for another company than the session now works in is refused. The shell names the company itself: `x-ketsuite-company` on same-origin `fetch`, and a cookie for forms the browser posts.
- Signing in through several providers that share an issuer reuses the live user that holds the subject instead of creating a second one. A subject linked to an existing user who cannot sign in is refused.
- Many admin pages now open in the client and their server screens and routes were rebuilt. Former rate plan and reservation addresses (`?create`, `?edit`, `?action`, `?finance`) redirect to the record or dialog that replaced them, and a form post to them answers 405. Code or tests that depend on the old markup of these pages must be checked.

### New public entries

- For a module outside the package that keeps KetSuite's behaviour and draws its own screens: `ui/page-kit`, `client-pages`, `later-pages`, `list-client`, `page-client`, `screen-island`, `write-form`, `write-form-suite`, `app-cache`, `livedoc/blocks`, `accounting-pages` and `accounting-pages/client`. The guide is "Pages you draw yourself" (`docs/ketsuite/self-drawn-pages`).
- The package root also exports server helpers a module outside the package needs: live documents, mail templates and delivery jobs, the working company of a session, inline file types, carrier booking, receipt settlement, order delivery details, refunds and kept credit, accounting transaction stages and tax changes, and the new `websiteRetailBackend` module.
- `./backend`, `./record-client`, `./ui` and `./user-backend` gained exports; none of the earlier entry paths was removed or renamed.

### Features

- Admin lists share one list core with one search history per list; pages open in the client from a warm shell; typed drafts are kept when leaving and saved against the version they began on; each company's cached data and each person's drafts are kept apart. A menu a role may not open is hidden.
- Stock: over-receipts within a company tolerance, shelf life in days for lots, Ahamove and Lalamove trips booked on an order's own parcel, a failed parcel sent again with another carrier.
- Sales: delivery hours, card message, ribbon text and list price on an order; refunds, cancellations and kept credit on paid orders; the work still open at the end of a day.
- Manufacturing: production orders drafted from sales, and approval of the floor's finished-goods reports before stock moves.
- Purchase and accounting: a mismatched vendor bill posts only after its difference is accepted; one invoice line can be split over several received products; tax and invoice series for 2027 can be chosen ahead.
- Website retail: each website sets its pricelist, warehouse and order intake; the customer channel API adds related products and saved addresses.
- Asset releases can be served per deployment and environment. They are off by default.

### Fixes

- Refusals of stale concurrent saves that were silently ignored; numbers posted before the page's script ran were read 1000 times smaller; accounting amounts are read in the reader's number format; a correcting invoice keeps the price mode of the original; guest orders from one phone number share one partner; input VAT counts direct expenses; SInvoice content is corrected and one sale is not issued twice.
- The package now serves new database columns and tables; `ketsuite serve` migrates them. Back up the database before upgrading.

## 0.2.0-rc.1

- Requires KetJS 1.1.0-rc.5: `@faifoapp/ketjs` and `@faifoapp/ketjs-view` are pinned to `1.1.0-rc.5`. KetJS rc.5 changes no API.
- KetJS 1.1.0-rc.5 serves `/_ket/asset`, `/_ket/view` and `/_ket/chunk` compressed with brotli or gzip and `Vary: Accept-Encoding`. A proxy in front of KetSuite must pass `Accept-Encoding` through and must not compress these responses again.
- The admin browser entries (islands, record dialogs, the shell behavior, grids) are built in one graph with the KetJS client compiler (`@faifoapp/ketjs-view-tools`). Code they share, such as Faifo Design, the icons drawn and Markdown, is written once to `ket-chunk-<hash>.mjs` in the backend module's `client/` assets and served immutable from `/_ket/chunk/`. Every entry and chunk ships with `.br` and `.gz` copies. All 99 entries together measure 1.87 MiB raw and 0.56 MiB brotli, down from 10.4 MiB and 2.86 MiB when each entry was its own bundle. The source maps of those per-entry builds are no longer written.
- Record dialogs declare `load: 'idle'`: the shell and the page's own islands load first, and dialog bundles load after paint or at the first interaction. A dialog whose bundle arrives late still opens the record named in the URL.
- Internal KetSuite packages are pinned to `0.2.0-rc.1`.
- Requires Faifo Design 0.7.1, which uses the same KetJS View `1.1.0-rc.5`, so an install holds one renderer.
- Icons are passed to Faifo Design as data from `faifo-design/icons` (`icon={iconPlus}`), never by name. Faifo Design 0.7 draws a name only once it is registered, and KetSuite registers none, so a bundle carries only the icons it draws. A host that passes names to Faifo Design components must import those icons or register them itself.

## 0.2.0-rc.0

- Requires KetJS 1.1.0-rc.4 and Node.js 24.x (24.24.0 or later) or Node.js 26.15.0 or later.
