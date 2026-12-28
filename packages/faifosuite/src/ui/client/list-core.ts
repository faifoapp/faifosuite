// What every list does with the server: read the query in force, drop the read it replaces, keep the
// answers of the queries before, forget them all when the session works in another company, and hold the
// rows of a query that is no longer the one asked for.
//
// `RowList`, the paged collection store, the CRM lists and the product list stand on it. Each keeps its own
// address, history, search and drawing; none reads, aborts, caches or holds rows by itself.
//
// The state is a KetJS Store and the answers live in a Mirror scoped to the working company, one of each
// for one mounted list. A query seen before shows at once and is read again behind it, for what others have
// changed since. The scope is followed when the list reads, never while it sits idle.
import { batch, createMirror, defineStore, signal } from '@faifoapp/ketjs-view'
import { createContextScope } from './context-scope.ts'
import { holdStaleRows, onStaleRows } from './stale-rows.ts'
import { readInContext } from './working-context.ts'

/** `ready`, or why the last read is not on screen. `loading` also while a known page is read again. */
export type ListPhase = 'loading' | 'ready' | 'failed' | 'offline' | 'denied'

/** A refresh that answers within this long replaces the rows without dimming them first. */
const DIM_AFTER = 150
const ANSWERS_KEPT = 20

/** A read the server refused, with the status it gave. */
export class ListReadError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`HTTP ${status}`)
    this.status = status
  }
}

/** The status of a failed read; 0 when no answer came. */
const statusOf = (error: unknown): number =>
  typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) || 0 : 0

export type ListCoreOptions<Answer> = {
  /** Names the query in force. Two queries with one name are the same page. */
  key: () => string
  /** One read of the query in force. It changes nothing on the server, and takes the body with it. */
  load: (signal: AbortSignal) => Promise<Answer>
  /**
   * What goes with a read, such as a projection kept on the device: `source` makes the read, again when the
   * company changes meanwhile; `offer` shows something until it answers. `null` is an answer not to show.
   */
  beside?: (
    source: () => Promise<Answer>,
    signal: AbortSignal,
    offer: (preview: Answer) => void,
  ) => Promise<Answer | null>
  /** The page the server rendered, which answers the query in force. */
  initial?: Answer | null
  /**
   * The region whose links do nothing while its rows answer another query. A list whose rows must stay open
   * meanwhile says why instead.
   */
  rows: string | { openWhileStale: string }
  online?: () => boolean
  /** The statuses that say the reader may not see the list. */
  denied?: readonly number[]
  /** The statuses after which no row read before may stay; `denied` unless named. */
  dropped?: readonly number[]
  /** The company changed: what the list keeps beside the rows goes with them. */
  left?: () => void
  /** A read begins, with the page kept for its query on screen if there is one. */
  began?: (kept: Answer | null) => void
  /** Before an answer shows, in the same batch: a page past the end moves the query to the last one. */
  settle?: (answer: Answer, replaces: Answer | null) => void
  shown?: (answer: Answer) => void
  /** With the status the server gave, 0 when no answer came. */
  failed?: (status: number) => void
}

export const createListCore = <Answer>(options: ListCoreOptions<Answer>) => {
  const store = defineStore('list.core', (_input: object, _deps: undefined, use) => {
    const online = options.online ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false)
    const denied = options.denied ?? [401, 403]
    const dropped = options.dropped ?? denied
    const phase = use.state<ListPhase>(options.initial ? 'ready' : 'loading')
    const dimmed = use.state(false)
    /** What is on screen was kept on the device; the server has not confirmed it. */
    const previewing = use.state(false)
    /** The query the shown rows answer, and how many requests are naming the next one. */
    const answered = use.state(options.initial ? options.key() : '')
    const asking = use.state(0)
    // Not store state: a Store freezes what it holds, and a list hands its rows to its own code.
    const answer = signal<Answer | null>(options.initial ?? null)

    const company = createContextScope()
    const mirror = use.own(
      createMirror({ scope: company.scope, gcMs: Number.POSITIVE_INFINITY, structuralSharing: false }),
    )
    const entry = (key: string) => ['list', key] as const
    let kept: string[] = []
    const keep = (key: string, value: Answer) => {
      mirror.seed(entry(key), value)
      kept = [...kept.filter((known) => known !== key), key]
      if (kept.length > ANSWERS_KEPT) mirror.remove(entry(kept.shift()!))
    }
    const forget = () => {
      kept = []
      mirror.remove(() => true)
    }

    let reading: AbortController | undefined
    let dimming: ReturnType<typeof setTimeout> | undefined
    let ended = false
    const undim = () => {
      clearTimeout(dimming)
      dimmed.set(false)
    }

    /**
     * Rows read for the company before must not come back from memory, nor stay on screen while the new ones
     * are read or after that read fails. Answers whether the company changed.
     */
    const follow = (): boolean => {
      const before = company.scope()
      company.follow()
      if (company.scope() === before) return false
      forget()
      batch(() => {
        answer.set(null)
        previewing.set(false)
        undim()
      })
      options.left?.()
      return true
    }

    const land = (value: Answer) => {
      batch(() => {
        options.settle?.(value, answer.peek())
        const key = options.key()
        keep(key, value)
        answer.set(value)
        answered.set(key)
        previewing.set(false)
        undim()
        phase.set('ready')
      })
      options.shown?.(value)
    }

    const refuse = (status: number) => {
      batch(() => {
        if (dropped.includes(status)) forget()
        if (dropped.includes(status) || previewing.peek()) answer.set(null)
        previewing.set(false)
        undim()
        phase.set(denied.includes(status) ? 'denied' : online() ? 'failed' : 'offline')
      })
      options.failed?.(status)
    }

    /** Whatever is being read may not answer any more. */
    const stop = () => {
      reading?.abort()
      undim()
    }

    /** Reads the query in force. `fresh` leaves the page kept for it aside. */
    const read = async (fresh = false): Promise<void> => {
      if (ended) return
      stop()
      const { signal: mine } = (reading = new AbortController())
      follow()
      const key = options.key()
      const known = (fresh ? undefined : mirror.peek<Answer>(entry(key))) ?? null
      batch(() => {
        if (known) {
          answer.set(known)
          answered.set(key)
        } else if (previewing.peek()) answer.set(null)
        previewing.set(false)
        phase.set('loading')
      })
      options.began?.(known)
      if (!known && answer.peek())
        dimming = setTimeout(() => {
          if (!mine.aborted) dimmed.set(true)
        }, DIM_AFTER)
      const source = () =>
        readInContext(() => {
          // A read that was replaced leaves the scope to the one that replaced it.
          if (!mine.aborted) follow()
          return options.load(mine)
        })
      const offer = (preview: Answer) => {
        if (mine.aborted || answer.peek()) return
        batch(() => {
          answer.set(preview)
          answered.set(key)
          previewing.set(true)
          undim()
        })
      }
      try {
        const value = await (options.beside ? options.beside(source, mine, offer) : source())
        if (!mine.aborted && value !== null) land(value)
      } catch (error) {
        if (mine.aborted) return
        follow()
        refuse(statusOf(error))
      }
    }

    /** The shown rows answer another query than the one in force, or the next one is being named. */
    const outdated = () => answer() !== null && (asking() > 0 || answered() !== options.key())
    const within = typeof options.rows === 'string' ? options.rows : ''
    const stale = () => within !== '' && outdated()
    /** Whether a click on `target` does nothing because of that. */
    const blocks = (target: EventTarget | null) => within !== '' && onStaleRows(target, within, stale)

    return {
      answer,
      phase,
      dimmed,
      previewing,
      outdated,
      stale,
      blocks,
      read,
      stop,
      follow,
      forget,
      /** Whether a page is kept for this query. */
      knows: (key: string) => mirror.peek(entry(key)) !== undefined,
      /** Nothing read so far may stay on screen or in memory, and nothing under way may answer. */
      drop: (next: ListPhase) => {
        stop()
        forget()
        batch(() => {
          answer.set(null)
          previewing.set(false)
          phase.set(next)
        })
      },
      /** Counts the requests that name the next query before the list knows it. */
      ask: (change: 1 | -1) => {
        asking.set(asking.peek() + change)
      },
      /** Holds the outdated rows for one lifetime. */
      hold: (lifetime: AbortSignal) => holdStaleRows(blocks, lifetime),
      /** The page the server rendered counts as read. */
      keepInitial: () => {
        if (options.initial) keep(options.key(), options.initial)
      },
      end: () => {
        ended = true
        stop()
      },
    }
  })({})
  return {
    ...store,
    dispose: () => {
      store.end()
      store.dispose()
    },
  }
}
export type ListCore<Answer> = ReturnType<typeof createListCore<Answer>>
