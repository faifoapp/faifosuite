// A list that asks for one page of one typed query: its query, its address and history, and its search. What
// it does with the server (reading, aborting, keeping, holding rows) is `list-core.ts`.
import { READS_ONLY } from '../drawn-company.ts'
import { batch, signal } from '@faifoapp/ketjs-view'
import { createListCore, ListReadError, type ListPhase } from './list-core.ts'
import { sameScope } from '../scope.ts'

export type CollectionQuery = {
  q: string
  state: string
  sort: string
  direction: 'asc' | 'desc'
  propertyId: string | null
  roomTypeId: string | null
  floorId: string | null
  from: string | null
  to: string | null
  page: number
  pageSize: number
}
export type CollectionPage = {
  query: CollectionQuery
  rows: Array<Record<string, unknown>>
  total: number
  page: number
  pages: number
  counts: { state: Record<string, number> }
  isEmpty: boolean
}
/** What the store itself reads of a query and an answer; a list with its own filters extends both. */
export type PagedQuery = { q: string; page: number; pageSize: number }
export type PagedAnswer<Q extends PagedQuery = PagedQuery> = {
  query: Q
  rows: Array<Record<string, unknown>>
  total: number
  page: number
  pages: number
  counts: unknown
}
export type CollectionPhase = ListPhase
export type CollectionBrowser = {
  href: () => string
  online: () => boolean
  fetch: typeof fetch
  push: (href: string) => void
  replace: (href: string) => void
}
type Options<Q extends PagedQuery, P extends PagedAnswer<Q>> = {
  source: string
  query: Q
  href: (query: Q) => string
  announce: (page: P) => string
  browser?: CollectionBrowser
  /**
   * A selector for the island region the rows are drawn in. A row does nothing from the moment
   * the query changes until the rows for it are here; a header or the pager is a choice of its own and
   * still answers. A screen whose rows must stay open meanwhile says why instead.
   */
  rows: string | { openWhileStale: string }
  /** What one row is within `rows`: the table's own by default, a list drawn another way names its own. */
  row?: string
  read?: (query: Q, signal: AbortSignal, preview: (answer: P) => void, source: () => Promise<P>) => Promise<P>
}

/** Pure until mounted. SSR and first hydration show exactly the same loading page. */
const queryKey = (query: PagedQuery) =>
  JSON.stringify(Object.entries(query).sort(([a], [b]) => a.localeCompare(b)))

/** One address whatever the order of its parameters; the hash names a place on the page, not a query. */
export const addressKey = (href: string) => {
  const url = new URL(href, 'http://ket.local')
  url.searchParams.sort()
  return url.pathname + url.search
}

/** Which page an address is: the path, and a record or dialog open over it. Its query is left out. */
export const placeOf = (href: string) => {
  const { pathname, searchParams } = new URL(href, 'http://ket.local')
  return [pathname, ...['record', 'create', 'dialog'].map((key) => searchParams.get(key) ?? '')].join('|')
}

export function createPagedCollectionStore<
  Q extends PagedQuery = CollectionQuery,
  P extends PagedAnswer<Q> = CollectionPage & PagedAnswer<Q>,
>(options: Options<Q, P>) {
  const query = signal<Q>(options.query)
  const announcement = signal('')
  const currentRow = signal<string | null>(null)
  const { browser, read: custom } = options
  let searchTimer: ReturnType<typeof setTimeout> | null = null
  /** The run of typing has its entry. A choice, Enter or a move through history ends the run; a pause does not. */
  let searchEntered = false
  let holding: AbortController | null = null
  let disposed = false
  const cancelSearch = () => {
    if (searchTimer !== null) clearTimeout(searchTimer)
    searchTimer = null
  }
  const core = createListCore<P>({
    key: () => queryKey(query()),
    rows:
      typeof options.rows === 'string'
        ? `${options.rows} ${options.row ?? '[data-ui="ft-row"]'}`
        : options.rows,
    online: () => browser?.online() ?? true,
    // A read of its own names a record's list too, which may be gone.
    dropped: custom ? [401, 403, 404] : [401, 403],
    load: async (signal) => {
      const response = await browser!.fetch(options.source, {
        method: 'POST',
        credentials: 'same-origin',
        signal,
        headers: { 'content-type': 'application/json', ...READS_ONLY },
        body: JSON.stringify(query()),
      })
      if (!response.ok) throw new ListReadError(response.status)
      const reply = (await response.json()) as { ok?: boolean; value?: P }
      if (!reply.ok || !reply.value) throw new ListReadError(response.status)
      const answer = reply.value
      if (
        !Array.isArray(answer.rows) ||
        answer.rows.length > 100 ||
        !Number.isSafeInteger(answer.total) ||
        answer.total < 0 ||
        !answer.query ||
        !answer.counts
      )
        throw new Error('invalid collection response')
      return answer
    },
    beside: custom && ((source, signal, offer) => custom(query(), signal, offer, source)),
    left: () => announcement.set(''),
    began: () => announcement.set(''),
    settle: (answer) => {
      const requested = query()
      query.set(answer.query)
      announcement.set(options.announce(answer))
      if (!browser || queryKey(answer.query) === queryKey(requested)) return
      // A corrected query corrects the address, unless the reader has gone on to another page, another
      // scope or a record.
      const corrected = options.href(answer.query)
      if (
        placeOf(browser.href()) === placeOf(corrected) &&
        sameScope(new URL(browser.href()), new URL(corrected, browser.href()))
      )
        browser.replace(corrected)
    },
    failed: () => announcement.set(''),
  })
  const load = async (fresh = false) => {
    if (!browser || disposed) return
    if (!holding && typeof window !== 'undefined') {
      holding = new AbortController()
      core.hold(holding.signal)
    }
    await core.read(fresh)
  }
  /**
   * The address already shown gets no second entry, or Back would seem to do nothing.
   * Answers whether an entry was added.
   */
  const write = (next: Q, history: 'push' | 'replace') => {
    if (!browser) return false
    const href = options.href(next)
    const added = history === 'push' && addressKey(href) !== addressKey(browser.href())
    if (added) browser.push(href)
    else browser.replace(href)
    return added
  }
  const navigate = (next: Q, history: 'push' | 'replace' | 'none' = 'push') => {
    cancelSearch()
    searchEntered = false
    query.set(next)
    currentRow.set(null)
    const added = history !== 'none' && write(next, history)
    void load()
    return added
  }
  const search = (text: string) => {
    cancelSearch()
    const next: Q = { ...query(), q: text, page: 1 }
    query.set(next)
    currentRow.set(null)
    // A keystroke that leaves the address alone, such as a trailing space, must not spend the burst's entry.
    if (write(next, searchEntered ? 'replace' : 'push')) searchEntered = true
    // An answer from before the keystroke must not erase the draft while the debounce is pending.
    core.stop()
    searchTimer = setTimeout(() => {
      searchTimer = null
      // The same text again, such as after a trailing space: the rows here already answer it.
      if (core.phase() === 'ready' && !core.outdated()) return
      void load()
    }, 250)
  }
  /** The reader left the list: nothing it was reading or about to read may answer any more. */
  const leave = () => {
    core.stop()
    cancelSearch()
    searchEntered = false
  }
  /**
   * Reads the entry Back or Forward returned to. The shell fetches the page again unless the list says the
   * entry is its own, and that would draw the list anew without the rows it has kept. An entry of another
   * page, another scope or a record or dialog over the list, and the way back from one, are the shell's.
   */
  const followHistory = (signal: AbortSignal, queryOf: (url: URL) => Q) => {
    // The shell may mount the list before it writes the address, and announces the page once it has.
    let shown = placeOf(location.href)
    document.addEventListener('ket:navigation-complete', () => (shown = placeOf(location.href)), { signal })
    document.addEventListener(
      'ket:popstate',
      (event) => {
        const next = new URL(location.href)
        const before = shown
        shown = placeOf(next.href)
        const list = new URL(options.href(query()), next)
        const own = `${list.pathname}|||`
        if (next.pathname !== list.pathname || !sameScope(next, list)) return leave()
        if (shown !== own) return
        if (before === own) event.preventDefault()
        navigate(queryOf(next), 'none')
      },
      { signal },
    )
  }
  return {
    query,
    value: core.answer,
    phase: core.phase,
    dimmed: core.dimmed,
    announcement,
    currentRow,
    load,
    navigate,
    followHistory,
    search,
    searching: () => searchTimer !== null,
    /** The shown rows answer another query than the one in force, or one is being named. */
    stale: core.outdated,
    /** Whether a click on `target` does nothing because of that. */
    blocks: core.blocks,
    /** Counts the requests that name the next query before the store knows it. */
    asking: core.ask,
    /** Reads again with nothing kept: after a failure, or when something the list shows was changed. */
    retry: () => {
      core.forget()
      void load(true)
    },
    invalidate: () => {
      core.forget()
      void load(true)
    },
    deny: () => {
      cancelSearch()
      batch(() => {
        core.drop('denied')
        announcement.set('')
      })
    },
    dispose: () => {
      disposed = true
      holding?.abort()
      cancelSearch()
      core.dispose()
    },
  }
}
export type PagedStore<Q extends PagedQuery, P extends PagedAnswer<Q>> = ReturnType<
  typeof createPagedCollectionStore<Q, P>
>
export type PagedCollectionStore = PagedStore<CollectionQuery, CollectionPage>
