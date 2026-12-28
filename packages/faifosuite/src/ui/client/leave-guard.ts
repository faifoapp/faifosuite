// What the reader typed and has not saved, asked about before the page under it goes.
//
// A record's dialog, a record's page and a full-page form each hold a draft of their own, in whichever
// bundle they came. They say so here, on the document they share; the shell's one router asks through
// KetJS's `beforeLeave`, which keeps the address and the history entries around it until the answer.

export type LeaveMode = 'push' | 'replace' | 'pop'

export type LeaveGuard = {
  /** Whether something typed is not saved. It only reads: it is asked on every navigation. */
  dirty: () => boolean
  /** Whether going to that address loses it. */
  loses: (to: URL, mode: LeaveMode) => boolean
  /** The question itself. An aborted signal takes it off the screen, unanswered. */
  ask: (signal: AbortSignal) => Promise<boolean>
  /** The reader agreed to lose it, here or in another guard's question. */
  release: () => void
  /**
   * A layer over the page. The page under it (a list following its filters, say) may own the history
   * entry gone to, and must not take it before the layer has been asked about.
   */
  over?: boolean
}

const GUARDS = Symbol.for('faifosuite.leave-guards')
type Holder = { [GUARDS]?: Set<LeaveGuard> }

const guardsOf = (document: Document): Set<LeaveGuard> => {
  const holder = document as unknown as Holder
  if (!holder[GUARDS]) {
    holder[GUARDS] = new Set()
    askBeforeUnload(document)
  }
  return holder[GUARDS]
}

/**
 * Leaving the document itself (Back past the page it opened on, a reload, a closed tab) never reaches
 * the router, so the browser asks, for every guard and once per document.
 */
const askBeforeUnload = (document: Document): void => {
  // The router asked, or had nothing to ask, before it started. When it then falls back to loading the
  // document, it announces the error first and the guards hold again: that is not a second departure.
  let agreed = false
  document.addEventListener('ket:navigation-start', () => (agreed = !draftHeld(document)))
  document.addEventListener('ket:navigation-complete', () => (agreed = false))
  document.addEventListener(
    'input',
    (event) => {
      if (event.isTrusted) agreed = false
    },
    { capture: true },
  )
  ;(document.defaultView ?? window).addEventListener('beforeunload', (event) => {
    if (agreed || !draftHeld(document)) return
    event.preventDefault()
    event.returnValue = ''
  })
}

/** Ask with this guard until `lifetime` ends. */
export const guardLeaving = (document: Document, guard: LeaveGuard, lifetime: AbortSignal): void => {
  if (lifetime.aborted) return
  const guards = guardsOf(document)
  guards.add(guard)
  lifetime.addEventListener('abort', () => guards.delete(guard), { once: true })
}

/** Whether anything typed on this document is not saved. */
export const draftHeld = (document: Document): boolean =>
  [...guardsOf(document)].some((guard) => guard.dirty())

/** The reader agreed to lose everything typed here, in a question of its own. */
export const releaseDrafts = (document: Document): void => {
  for (const guard of guardsOf(document)) guard.release()
}

/** Whether the reader may go there: at most one question, whose answer holds for every draft on screen. */
export const mayLeaveTo = async (
  document: Document,
  { to, mode, signal }: { to: URL; mode: LeaveMode; signal: AbortSignal },
): Promise<boolean> => {
  const losing = [...guardsOf(document)].filter((guard) => guard.dirty() && guard.loses(to, mode))
  const asked = losing.find((guard) => guard.over) ?? losing.at(-1)
  if (!asked) return true
  if (!(await asked.ask(signal)) || signal.aborted) return false
  for (const guard of losing) guard.release()
  return true
}

type BeforeLeave = (change: { to: URL; mode: LeaveMode; signal: AbortSignal }) => Promise<boolean>

/**
 * The router's `beforeLeave`, there only while a draft is held. With one declared, KetJS puts the
 * address back before it asks, on every Back: three history steps, each of which the lists and records
 * that follow `popstate` would answer, for a page that has nothing to lose.
 */
export const whileDraftHeld = <Router extends object>(document: Document, router: Router): Router => {
  let promised = false
  const beforeLeave: BeforeLeave = (change) => {
    promised = false
    return mayLeaveTo(document, change)
  }
  return Object.defineProperty(router, 'beforeLeave', {
    configurable: true,
    enumerable: true,
    get: () => {
      // KetJS looks first and calls once the address is back; what it saw must still be there.
      if (!promised && !draftHeld(document)) return undefined
      promised = true
      return beforeLeave
    },
  })
}

/** Keep the page under a layer from taking the history entry the layer has yet to be asked about. */
export const askLayersFirst = (document: Document, lifetime: AbortSignal): void => {
  document.defaultView?.addEventListener(
    'ket:popstate',
    (event) => {
      const to = new URL(document.location.href)
      for (const guard of guardsOf(document))
        if (guard.over && guard.dirty() && guard.loses(to, 'pop')) {
          event.stopImmediatePropagation()
          return
        }
    },
    { capture: true, signal: lifetime },
  )
}

/** The page read again where it stands, not left. */
export const sameAddress = (to: URL, current: { pathname: string; search: string }): boolean =>
  to.pathname === current.pathname && to.search === current.search
