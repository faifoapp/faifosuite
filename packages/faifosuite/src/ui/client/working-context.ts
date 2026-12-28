// The session works in one company, and every tab of the browser shares it. A tab that changes it
// tells the others, so that a read they are still waiting for is made again instead of drawn. The tab can
// only tell them once its client runs, which may be after such a read is answered; the cookie the server
// sends with the change is there before.

import { WORKING_CONTEXT_COOKIE } from '../working-context-cookie.ts'

const CONTEXT_KEY = 'faifosuite:context'

// Several bundles run in one document, each with its own copy of this file: they count together.
const CONTEXT = Symbol.for('faifosuite.working-context')
type State = {
  changes: number
  named: string | undefined
  /** Brings the shell to the company an answer was given for (drawn-company.ts). */
  settle?: (changes: number) => Promise<void>
}
type Holder = { [CONTEXT]?: State }

const stateOf = (): State | undefined => (document as unknown as Holder)[CONTEXT]

/** What to do with an answer before its reader gets it, once for the document. */
export const settleAnswers = (settle: State['settle']): void => {
  contextChanges()
  const state = stateOf()
  if (state) state.settle = settle
}

/** The last change the server named to this browser, if any. */
const namedChange = (): string | undefined => {
  try {
    return document.cookie?.split('; ').find((pair) => pair.startsWith(`${WORKING_CONTEXT_COOKIE}=`))
  } catch {
    // A document without cookies has only the word of the other tabs.
    return undefined
  }
}

/** How many times another tab may have changed the company since this document first asked. */
export const contextChanges = (): number => {
  if (typeof document === 'undefined') return 0
  const holder = document as unknown as Holder
  let state = holder[CONTEXT]
  if (!state) {
    const counted: State = { changes: 0, named: namedChange() }
    state = holder[CONTEXT] = counted
    globalThis.addEventListener?.('storage', ({ key }) => {
      if (key === CONTEXT_KEY) counted.changes++
    })
  }
  const named = namedChange()
  if (named !== state.named) {
    state.named = named
    state.changes++
  }
  return state.changes
}

/**
 * A check that calls `forget` once for each change of company since the last check. A list makes it
 * before every read, each repeat of `readInContext` included, and after a failed one.
 */
export const forgetOnContextChange = (forget: () => void): (() => void) => {
  let known = contextChanges()
  return () => {
    const changes = contextChanges()
    if (changes === known) return
    known = changes
    forget()
  }
}

/**
 * Runs `listener` once for each change of company another tab tells of, also while this one sits idle. The
 * page that changes it tells of it when its client starts, when it is left and when the next one starts, for
 * it cannot know which of these was heard. The cookie says whether they tell of the same change.
 */
export const onContextChange = (listener: () => void, signal: AbortSignal): void => {
  contextChanges()
  let heard = namedChange()
  globalThis.addEventListener?.(
    'storage',
    ({ key }) => {
      if (key !== CONTEXT_KEY) return
      const named = namedChange()
      // Without a name every word may be a new change.
      if (named !== undefined && named === heard) return
      heard = named
      listener()
    },
    { signal },
  )
}

/** Tell the other tabs that the session may work in another company now. */
export const announceContextChange = (): void => {
  try {
    localStorage.setItem(CONTEXT_KEY, String(performance.timeOrigin + performance.now()))
  } catch {
    // Without storage an open tab shows the new company from its next page on.
  }
}

/**
 * Read, and read again when the company changed before the answer came: that answer was given for the
 * company before. `read` includes taking the body, and must change nothing on the server.
 */
export const readInContext = async <T>(read: () => Promise<T>): Promise<T> => {
  for (;;) {
    const before = contextChanges()
    const answer = await read()
    if (contextChanges() !== before) continue
    // What is read is shown and written back under the company it was read in.
    if (typeof document !== 'undefined') await stateOf()?.settle?.(before)
    if (contextChanges() === before) return answer
  }
}
