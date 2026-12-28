import { batch } from '@faifoapp/ketjs-view'
import type { IslandController } from '@faifoapp/ketjs-view'
import { createSearchFilterView } from 'faifo-design'
import type { SearchFilterApplyInput, SearchFilterConfig } from 'faifo-design'
import { placeOf } from './paged-collection-store.ts'
import { typedHistory } from './typed-history.ts'

const FIELD = '[data-ui="search-filter-input"]'
/** What a phone filters a list in: a modal dialog over the page, its field included. */
const OPEN_SHEET = 'dialog[data-ui="search-filter-sheet"][open]'
/** A query being named by the server. */
type Request = {
  /** Submitted or chosen: it keeps its entry of history when the next one is asked for before its answer. */
  step: boolean
  /** Resolves once the list has moved to it, or never will. */
  moved: Promise<void>
  drop: () => void
}
type MountContext = Parameters<NonNullable<IslandController['mount']>>[0]

/** A query and what the reader typed say the same thing; only the spaces around the words may differ. */
const sameWords = (one: string, other: string) => one.trim() === other.trim()

/**
 * The words in force, as the field shows them. A list that searches as the reader types may send them only
 * as the chip beside the field; a bar that turns a submitted search into that chip empties its field.
 */
const wordsOf = (config: SearchFilterConfig): string =>
  config.query ??
  (config.applyOnInput ? config.facets.find(({ id }) => id === 'query:current')?.label : undefined) ??
  ''

type ListSearchOptions<T> = {
  id: string
  config: SearchFilterConfig
  /** The query the bar asks for, read from its input or asked of the server. */
  target: (input: SearchFilterApplyInput, signal: AbortSignal) => T | Promise<T>
  /** Moves the list to it, and answers whether that added a history entry. */
  go: (target: T, history: 'push' | 'replace') => boolean
  /** Whether a link stays in the list with another query. Any other link leaves the list. */
  stays: (next: URL) => boolean
  /** Whether a click does nothing because the row it is on answers an earlier query. */
  blocks?: (target: EventTarget | null) => boolean
  /** Counts the requests that name the next query before the list knows it. */
  asking?: (change: 1 | -1) => void
}

/**
 * The search bar of a client list: the one place that decides what a search does to history, when a
 * pending one is dropped, and whose text the field shows.
 *
 * - One run of typing is one history entry, and Enter ends the run (`typedHistory`).
 * - A search submitted before the one before it was answered waits for it, so each gets its entry. Only a
 *   pause in typing gives way to what is asked next.
 * - A link of the list, another page, a record opened over the list and Back or Forward drop what the bar
 *   was still asking or about to ask, so a late answer cannot move the reader again. After a link of the
 *   list the words not searched yet stay in the field; after the others it shows the query in force.
 * - The filter sheet of a phone stays open over the choices made in it, and closes when the reader goes
 *   elsewhere: it covers the page they went to.
 * - An answer that arrives while the reader is typing brings the bar's choices up to date, not its text.
 */
export function createListSearch<T>(options: ListSearchOptions<T>) {
  const { id } = options
  const typed = typedHistory()
  /** The bar as the last answer described it. */
  let config = options.config
  /** The query the bar was last given; it sets its field only when this changes. */
  let given = config.query ?? ''
  /** What the field holds. */
  let text = wordsOf(config)
  /** Typed, and not asked for yet. */
  let unsent = false
  /** The page the words were typed on. */
  let from: string | null = null
  /** The query in force when a link of the list kept unsearched words in the field. */
  let keptOver: string | null = null
  /** The requests still open, in the order they were asked, which is the order the list moves in. */
  const requests = new Set<Request>()
  /** The choices the bar was last asked for, which it shows until an answer says otherwise. */
  let chosen: Pick<SearchFilterApplyInput, 'facets' | 'customFilters'> | null = null
  let openSheet = (): Element | null => null

  const bar = createSearchFilterView(
    { id, config },
    {
      apply: async (input: SearchFilterApplyInput, signal: AbortSignal, context) => {
        const asked = from ?? placeOf(location.href)
        from = null
        unsent = false
        keptOver = null
        text = input.query
        chosen = input
        const source = context?.source ?? 'filter'
        const step = source !== 'typing'
        const move = typed.ask(input, source)
        for (const request of [...requests]) if (!request.step) request.drop()
        const before = [...requests].map((request) => request.moved)
        const controller = new AbortController()
        // The bar aborts its signal as it asks for the next query, which must not lose a step its entry.
        const stopped = step ? controller.signal : AbortSignal.any([signal, controller.signal])
        const go = (target: T) => {
          // Another page or a record over the list took the address without a link being followed.
          if (placeOf(location.href) !== asked) return leave()
          move((history) => options.go(target, history))
        }
        const found = options.target(input, stopped)
        if (!(found instanceof Promise) && !before.length) {
          if (!stopped.aborted) go(found)
          return
        }
        let moved = () => {}
        const close = () => {
          if (requests.delete(mine)) options.asking?.(-1)
        }
        const mine: Request = {
          step,
          moved: new Promise((resolve) => (moved = resolve)),
          drop: () => {
            controller.abort()
            close()
          },
        }
        requests.add(mine)
        options.asking?.(1)
        try {
          const target = await found
          await Promise.all(before)
          close()
          if (!stopped.aborted) go(target)
        } catch (error) {
          if (!stopped.aborted) throw error
        } finally {
          close()
          moved()
        }
      },
    },
  )

  /** Shows the bar as `config` has it, with `words` in the field. */
  const show = (words: string) => {
    batch(() => {
      // The bar leaves its field alone when it is given the query it already had.
      if (words !== text && words === given) bar.update?.({ id, config: { ...config, query: `${words} ` } })
      bar.update?.({ id, config: { ...config, query: words } })
    })
    text = given = words
  }

  /** Ends the pause and the request that are still open, and shows the choices in force. */
  const drop = (words: string) => {
    typed.end()
    from = null
    unsent = false
    for (const request of [...requests]) request.drop()
    batch(() => {
      bar.cancel()
      // A choice the list moved to, and has no answer for yet, is the bar's own by now: it goes back only
      // when the bar is told that it showed it.
      if (chosen) {
        const customFilters = chosen.customFilters.map((rule) => ({ ...rule, label: '' }))
        bar.update?.({ id, config: { ...config, facets: chosen.facets, customFilters } })
      }
      bar.update?.({ id, config: { ...config, query: `${words} ` } })
      bar.update?.({ id, config: { ...config, query: words } })
    })
    chosen = null
    text = given = words
  }
  const pending = () => unsent || requests.size > 0

  /** Asked as Escape asks it, so the bar knows its sheet is closed. */
  const closeSheet = (sheet: Element | null) =>
    sheet?.dispatchEvent(new Event('cancel', { cancelable: true }))

  /** The reader followed a link of the list. */
  const end = () => {
    if (!pending()) return typed.end()
    // Set first: dropping changes the bar's choices, and an effect that follows the answers then runs again
    // with the answer in hand, which must find the words kept.
    keptOver = wordsOf(config)
    drop(text)
  }
  /** The reader went to another page or opened a record over the list. */
  const away = () => {
    keptOver = null
    const words = wordsOf(config)
    if (pending() || !sameWords(text, words)) drop(words)
    else typed.end()
  }
  /** The page is no longer the one the bar was used on, or the reader moved through history. */
  const leave = () => {
    closeSheet(openSheet())
    away()
  }

  return {
    view: () => bar.view(),
    /** `context.root` holds the bar, somewhere under it. */
    mount: (context: MountContext) => {
      const root = context.root as unknown as HTMLElement
      const { lifetime } = context
      const element = (root.querySelector('[data-ui="search-filter"]') ??
        root) as unknown as MountContext['root']
      bar.mount?.({ ...context, root: element })
      openSheet = () => root.querySelector(OPEN_SHEET)
      root.addEventListener(
        'input',
        (event) => {
          const field = event.target as HTMLInputElement
          if (!field.matches?.(FIELD)) return
          text = field.value
          unsent = true
          from ??= placeOf(location.href)
        },
        { capture: true, signal: lifetime },
      )
      window.addEventListener(
        'click',
        (event) => {
          if (event.defaultPrevented || event.button !== 0) return
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          if (options.blocks?.(event.target)) return
          const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href]')
          if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
          const next = new URL(link.href, location.href)
          if (next.origin !== location.origin) return
          const here = new URL(location.href)
          if (next.hash && next.pathname + next.search === here.pathname + here.search) return
          // Closing the sheet takes its content away, and the link may be in it: the click goes first.
          const sheet = openSheet()
          if (sheet) setTimeout(() => closeSheet(sheet))
          if (options.stays(next)) end()
          else away()
        },
        { capture: true, signal: lifetime },
      )
      // The shell announces a page it opens, and Back or Forward within one, on the document.
      for (const kind of ['ket:navigation-start', 'ket:popstate'])
        document.addEventListener(kind, leave, { signal: lifetime })
      window.addEventListener('popstate', leave, { signal: lifetime })
    },
    /** Brings the bar to what an answer says, without touching words the reader has not searched yet. */
    follow: (next: SearchFilterConfig) => {
      config = next
      // The answer to this request brings the bar up to date; showing this one would end the request.
      if (requests.size) return
      chosen = null
      const query = wordsOf(next)
      if (keptOver !== null && !sameWords(keptOver, query)) keptOver = null
      show(unsent || keptOver !== null || sameWords(text, query) ? text : query)
    },
    dispose: () => {
      typed.end()
      for (const request of [...requests]) request.drop()
      openSheet = () => null
      bar.dispose?.()
    },
  }
}
export type ListSearch = ReturnType<typeof createListSearch>
