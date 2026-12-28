// The product list's store: the query in the URL, the answer read for it, the selection and
// the dialog that asks before a bulk archive or delete. The three islands (controls, results,
// footer) draw from it and share it by the island key; nothing here is module state.
import { batch, signal } from '@faifoapp/ketjs-view'
import { rememberRowAnchor, restoreRowAnchor, rowAnchorHref, takeRowAnchor } from 'faifo-design'
import { createProductCache, productReadRefused } from '../cache.ts'
import { productListProjection } from '../cache-projection.ts'
import { createBulkConfirm } from './bulk/confirm.ts'
import type { BulkAction } from './bulk/confirm.ts'
import { createWording } from './present.ts'
import { PRODUCT_LIST_PATH, RETRY_ID, SEARCH_ID } from './paths.ts'
import { pageNumberOf } from './query.ts'
import { callFunction } from './rpc.ts'
import { productSearchConfig } from './search-bar.ts'
import type { ProductListAnswer, ProductListProps, ProductListRow } from './types.ts'
import { createListCore } from '../../../../ui/client/list-core.ts'
import { createListSearch } from '../../../../ui/client/list-search.ts'
import { addressKey } from '../../../../ui/client/paged-collection-store.ts'
import { copyScope, sameScope } from '../../../../ui/scope.ts'

/** What opens a product: a table row, or a card in the card view. */
const ROWS = '[data-product-list] :is([data-ui="ft-row"], [data-ui="content-card"])'

type Projection = NonNullable<ReturnType<typeof productListProjection>>
/** What the device keeps of an answer, drawn as one: the rows' names and codes, nothing that may be old. */
const previewOf = (preview: Projection, href: string): ProductListAnswer => ({
  ...preview,
  href,
  query: {
    presets: [],
    filters: [],
    groupBy: [],
    sort: [],
    openGroups: [],
    groupPages: {},
    page: preview.page,
    includeArchived: false,
  },
  rows: preview.rows.map((row) => ({
    ...row,
    categoryId: null,
    category: null,
    uomId: null,
    unit: null,
    image: null,
    margin: null,
    available: null,
  })),
  groups: null,
  counts: {},
  sort: {},
  favorites: [],
  next: null,
  previous: null,
  money: false,
  stock: false,
})

export const createListStore = (props: ProductListProps, release: () => void) => {
  const wording = createWording(props)
  const href = signal(props.href)
  const selection = signal<{ ids: string[]; anchor: string | null }>({ ids: [], anchor: null })
  const confirming = signal<BulkAction | null>(null)
  const currentRow = signal<string | undefined>(undefined)
  const missingRow = signal(false)
  const bulkError = signal<BulkAction | null>(null)
  const confirm = createBulkConfirm(confirming)

  let cache: ReturnType<typeof createProductCache> | undefined
  const run = {
    root: undefined as HTMLElement | undefined,
    anchor: null as ReturnType<typeof takeRowAnchor>,
  }

  const barOf = (answer: ProductListAnswer) =>
    productSearchConfig(props.search, answer.query, answer.favorites, answer.href)
  const dropSelection = () => {
    selection.set({ ids: [], anchor: null })
    confirm.close()
  }

  const core = createListCore<ProductListAnswer>({
    key: href,
    load: (signal) => callFunction<ProductListAnswer>(props.read, inputOf(href()), signal),
    // What the device kept of this query shows until the server answers, once it has confirmed the reader.
    beside: async (source, signal, offer) => {
      const asked = href()
      const reading = source()
      const ticket = cache?.read<Projection>({ source: props.read }, inputOf(asked), signal, (preview) =>
        offer(previewOf(preview, asked)),
      )
      try {
        const answer = await reading
        if (ticket?.current() === false) return null
        ticket?.finish(productListProjection(answer))
        return answer
      } finally {
        ticket?.finish()
      }
    },
    rows: ROWS,
    dropped: [401, 403, 404],
    left: dropSelection,
    // The bar says what the rows answer, also when reading them again fails.
    began: (kept) => kept && search.follow(barOf(kept)),
    settle: (answer) => {
      // A page past the end comes back clamped; the URL says so without a new entry.
      if (answer.page !== pageNumberOf(href()) && !answer.groups) {
        const here = new URL(location.href)
        // Not when the reader has gone on to another page, another scope or a record.
        if (staysInList(here)) history.replaceState(history.state, '', `${answer.href}${here.hash}`)
        href.set(answer.href)
      }
      const kept = new Set(answer.rows.map((row) => row.id))
      selection.set({ ids: selection().ids.filter((id) => kept.has(id)), anchor: selection().anchor })
    },
    shown: (answer) => {
      search.follow(barOf(answer))
      if (run.anchor && run.root)
        requestAnimationFrame(() => {
          if (run.anchor && run.root) missingRow.set(!restoreRowAnchor(run.root, run.anchor))
          run.anchor = null
        })
    },
    failed: (status) => {
      if (productReadRefused(status)) void cache?.invalidate(false)
    },
  })
  const { phase } = core
  const inputOf = (asked: string) => ({ href: asked, pageSize: props.pageSize, timezone: props.timezone })
  const load = async () => {
    if (!cache?.ended()) await core.read()
  }

  const navigate = (next: string, mode: 'push' | 'replace' = 'push') => {
    batch(() => {
      selection.set({ ids: [], anchor: null })
      currentRow.set(undefined)
      missingRow.set(false)
      bulkError.set(null)
      href.set(next)
    })
    run.anchor = null
    if (mode === 'replace') history.replaceState(history.state, '', next)
    else history.pushState(null, '', next)
    void load()
  }

  /** The routes a list link may follow in place; a record modal over the list or another scope is the shell's. */
  const served = new URL(props.href, 'http://ket.local')
  const staysInList = (next: URL) =>
    next.pathname === PRODUCT_LIST_PATH && !next.searchParams.has('record') && sameScope(next, served)

  const search = createListSearch<string>({
    id: SEARCH_ID,
    config: { ...props.search, capabilities: { ...props.search.capabilities, favorites: false } },
    target: async (input, signal) => {
      const answer = await callFunction<{ href: string }>(
        String(props.search.manager?.applyFunction ?? 'product_backend.applySearchFilter'),
        { ...input, ...(props.search.manager?.applyInput ?? {}), returnTo: href() },
        signal,
      )
      return answer.href
    },
    // The address already shown gets no second entry, or Back would seem to do nothing.
    go: (next, history) => {
      const added = history === 'push' && addressKey(next) !== addressKey(location.href)
      navigate(next, added ? 'push' : 'replace')
      return added
    },
    stays: staysInList,
    blocks: core.blocks,
    asking: core.ask,
  })

  /** The page of a row, whose way back names the row so the list returns to it. */
  const recordHref = (row: ProductListRow) => {
    const url = new URL(`${PRODUCT_LIST_PATH}/${encodeURIComponent(row.id)}`, 'http://ket.local')
    if (wording.lang === 'en') url.searchParams.set('lang', 'en')
    copyScope(new URL(href(), url), url)
    url.searchParams.set('returnTo', rowAnchorHref(href(), row.id))
    return `${url.pathname}${url.search}`
  }

  /** The results island's lifetime: the history, a saved record and the network coming back. */
  const start = (context: { root: unknown; lifetime: AbortSignal }, onClick: (event: Event) => void) => {
    const active = context.lifetime
    run.root = context.root as unknown as HTMLElement
    run.anchor = takeRowAnchor()
    currentRow.set(run.anchor?.id)
    // A fragment mounts before the shell updates location.href. Start from the
    // list's own URL so reads and bulk returns cannot inherit the previous record.
    const url = new URL(props.href, location.href)
    if (['delete', 'archive'].includes(url.searchParams.get('bulkError') ?? '')) {
      bulkError.set(url.searchParams.get('bulkError') === 'archive' ? 'archive' : 'delete')
      url.searchParams.delete('bulkError')
      if (new URL(location.href).pathname === url.pathname)
        history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }
    href.set(`${url.pathname}${url.search}`)
    cache = createProductCache(active, url, props.lang, (reason) => {
      if (reason === 'mutation') core.forget()
      else {
        dropSelection()
        core.drop(reason === 'session' ? 'denied' : 'loading')
      }
      if (reason !== 'session') void load()
    })
    run.root.addEventListener('click', onClick, { signal: active })
    core.hold(active)
    document.addEventListener(
      'ket:popstate',
      (event) => {
        const next = new URL(location.href)
        if (!staysInList(next)) return
        if (document.querySelector('[data-ui="modal-layer"][data-route-modal="true"]')) return
        event.preventDefault()
        if (confirming()) confirm.close()
        batch(() => {
          selection.set({ ids: [], anchor: null })
          href.set(`${next.pathname}${next.search}`)
        })
        void load()
      },
      { signal: active },
    )
    // A saved record: the list reads itself again, so the shell need not re-fetch the page.
    document.addEventListener(
      'faifo:records-changed',
      (event) => {
        event.preventDefault()
        core.forget()
        void load()
      },
      { signal: active },
    )
    window.addEventListener(
      'online',
      () => {
        if (phase() === 'offline') void load()
      },
      { signal: active },
    )
    void load()
  }

  const stop = () => {
    core.dispose()
    release()
  }

  /** Every link in the list stays in it; a row's link leaves for its page and is remembered. */
  const onClick = (event: Event) => {
    // A click the core holds is on a row of the query before.
    if (event.defaultPrevented) return
    const target = event.target as Element
    if (target.closest(`#${RETRY_ID}`)) {
      void load()
      return
    }
    if (
      confirming() &&
      target.closest('[data-ui="modal-close"], [data-ui="modal-backdrop"], [data-client-modal-close]')
    ) {
      event.preventDefault()
      confirm.close()
      return
    }
    const link = target.closest<HTMLAnchorElement>('a[href]')
    const mouse = event as MouseEvent
    if (!link || mouse.metaKey || mouse.ctrlKey || mouse.shiftKey || mouse.altKey || mouse.button !== 0)
      return
    const next = new URL(link.href, location.href)
    if (next.origin !== location.origin) return
    if (next.pathname.startsWith(`${PRODUCT_LIST_PATH}/`)) {
      rememberRowAnchor(link)
      return
    }
    if (!staysInList(next)) return
    // preventDefault alone keeps the shell from following the link; the click
    // still bubbles so the document closes an open filter popover or menu.
    event.preventDefault()
    navigate(`${next.pathname}${next.search}`)
  }

  return {
    props,
    wording,
    href,
    result: core.answer,
    showingPreview: core.previewing,
    phase,
    dimmed: core.dimmed,
    selection,
    confirming,
    currentRow,
    missingRow,
    bulkError,
    confirm,
    completeBulk() {
      batch(() => {
        confirm.close()
        selection.set({ ids: [], anchor: null })
        bulkError.set(null)
      })
      document.dispatchEvent(
        new CustomEvent('faifo:records-changed', { detail: { kind: 'product.template' }, cancelable: true }),
      )
    },
    search,
    load,
    navigate,
    recordHref,
    start,
    stop,
    onClick,
  }
}

export type ListStore = ReturnType<typeof createListStore>
