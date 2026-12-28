---
title: Pages you draw yourself
description: The public entries for an application that draws its own frame, lists and records on top of FaifoSuite's behaviour.
---

An application outside the package may draw its own frame and screens and still use FaifoSuite's reads,
navigation, sign-in and server services. `e2e/self_drawn/` is a working example of such a page, on sample
data.

## In the browser

None of these entries brings a component of Faifo Design.

| Entry | What it gives |
| --- | --- |
| `faifosuite/list-client` | A list read page by page: `createPagedCollectionStore` (search, old rows held while the next are read, the address), `createListCore` for another reader, `addressKey`, `placeOf`, `rereadOnReturn`, `holdStaleRows`, `onStaleRows`, `typedHistory` |
| `faifosuite/page-client` | The leave guard (`guardLeaving`, `mayLeaveTo`, `whileDraftHeld`), `softNavigate`, `createScreenRead`, the company the session works in (`onContextChange`, `readInContext`, `announceContextChange`) and the scope in an address (`copyScope`, `scopeQuery`) |
| `faifosuite/screen-island` | `screenIsland` for a screen that only reads; you draw the wait and the failure |
| `faifosuite/write-form` | A form that writes one record, with refusals and conflicts |
| `faifosuite/livedoc/blocks` | `BLOCK_TYPES`, the block types of the document editor |

`createPagedCollectionStore` holds the rows it finds with `rows` and `row`; name both when the rows are
your own markup.

```ts
// File: your-module/client.ts
const store = createPagedCollectionStore({
  source: '/notes/read',
  query,
  href,
  announce,
  rows: '[data-notes-rows]',
  row: '[data-notes-row]',
  browser,
})
```

A frame without FaifoSuite's shell registers the router itself, in a behaviour of its own. A behaviour runs
on every page of the deployment, the sign-in page included, so return early when the frame is not there.

```ts
// File: your-module/client.ts
export const shell: BrowserBehavior = ({ document, navigation, lifetime }) => {
  if (!document.querySelector('[data-notes-frame]')) return
  const unregister = navigation.registerRouter!(whileDraftHeld(document, { resolve: () => undefined }))
  document.addEventListener(
    NAVIGATE_EVENT,
    (event) => {
      event.preventDefault()
      void navigation.navigate((event as CustomEvent<NavigateDetail>).detail.href)
    },
    { signal: lifetime },
  )
  return unregister
}
```

## Help, the account box and the company

- **Help** is Faifo Design's behaviour, `attachHelpDrawers` from `faifo-design/help/runtime`. It opens the
  `dialog[data-ui="help-drawer"]` of the content in view from a `button[name="screen-help"]`, and closes it
  from `[data-ui="help-close"]`. Render the guide of each page inside its content slot, so a soft
  navigation brings the right one.
- **The account box** draws what `viewerOf` from `faifosuite/backend` answers: the name, the
  company, and the addresses of the profile, the company switch (each null without its module) and the
  sign out, which is a `POST` form.
- **A change of company** on a route of your own sends `set-cookie: workingContextCookie()` from
  `faifosuite`, and the tab that made it calls `announceContextChange`. Other tabs hear it with
  `onContextChange`.

## On the server

The root entry also exports what a module needs beside the standard models:

- Documents: `getOrCreateLive`, `snapshotBlocksOf` (the blocks of the copy held in memory),
  `forgetLiveDocument` (after a document is deleted) and `BLOCK_TYPES`.
- Mail: `queueTemplate`, `deliveryEnvelope`, and `createMailTransportJobs` with a `MailDeliveryGuard` that
  may refuse a delivery just before it is sent.
- People and files: `contextOptionsHandler` (the companies and branches a person may work in),
  `workingContextCookie` and `inlineTypes` (the file types a page may open in place).
