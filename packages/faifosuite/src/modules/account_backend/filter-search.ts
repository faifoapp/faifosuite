// A report list is asked for by a form (its period) and narrowed by a search bar beside it. The bar
// changes the address without drawing the page again, so the search the form was drawn with goes
// stale: whatever sends the form has to take the search from the address.
import type { BrowserBehavior } from '@faifoapp/ketjs'

/** Keep what the form asks for itself; take everything else from `at`, but start at the first page. */
export const withCurrentSearch = (at: URL, asked: readonly string[], data: FormData): void => {
  for (const name of new Set(data.keys())) if (!asked.includes(name)) data.delete(name)
  for (const [name, value] of at.searchParams)
    if (name !== 'page' && !asked.includes(name)) data.append(name, value)
}

/** For each form, by its id, the parameters that are its own. */
export const keepSearch =
  (forms: Readonly<Record<string, readonly string[]>>): BrowserBehavior =>
  ({ document }) => {
    const lifetime = new AbortController()
    document.addEventListener(
      'formdata',
      (event) => {
        const id = (event.target as Element).id
        if (Object.hasOwn(forms, id))
          withCurrentSearch(new URL(document.location.href), forms[id]!, event.formData)
      },
      { signal: lifetime.signal },
    )
    return () => lifetime.abort()
  }

const period = ['dateFrom', 'dateTo']

/** It stays with the document: a report drawn by the server is asked for before any client page came. */
export const accountingFilterSearch = keepSearch({
  'general-ledger-filter': ['accountId', ...period],
  'partner-statement-filter': ['partnerId', ...period],
})
