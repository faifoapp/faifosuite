// When a kind of record last changed in this browser. A projection kept on disk reads it before it is
// shown: a receipt or a bill is saved on a page where the order that names it is not open.

const CHANGES_KEY = 'faifosuite:record-changes'
const LIMIT = 32
/** An accounting document posts a native form, which announces no change of its own. */
const ACCOUNTING_PATH = /^\/admin\/accounting\//
export const ACCOUNTING_CHANGE = 'account.document'

type Changes = Record<string, number>

const readChanges = (): Changes => {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(CHANGES_KEY) ?? '{}')
    if (!kept || typeof kept !== 'object' || Array.isArray(kept)) return {}
    return Object.fromEntries(Object.entries(kept).filter(([, at]) => Number.isSafeInteger(at)))
  } catch {
    return {}
  }
}

export const noteRecordChange = (kind: string): void => {
  try {
    const changes = Object.entries({ ...readChanges(), [kind]: Date.now() })
    changes.sort(([, left], [, right]) => right - left)
    localStorage.setItem(CHANGES_KEY, JSON.stringify(Object.fromEntries(changes.slice(0, LIMIT))))
  } catch {
    // Without storage a kept projection still ends with its own short lifetime.
  }
}

/** The last time a record of a matching kind changed, or 0. */
export const lastRecordChange = (matches: (kind: string) => boolean): number =>
  Math.max(
    0,
    ...Object.entries(readChanges())
      .filter(([kind]) => matches(kind))
      .map(([, at]) => at),
  )

/** Runs when another tab notes a change. */
export const onRecordChangeElsewhere = (listener: () => void, signal: AbortSignal): void => {
  globalThis.addEventListener?.(
    'storage',
    (event) => {
      if (event.key === CHANGES_KEY) listener()
    },
    { signal },
  )
}

/** The shell notes every change its pages announce, and a posted accounting form once it is answered. */
export const installRecordChanges = (document: Document, signal: AbortSignal): void => {
  document.addEventListener(
    'faifo:records-changed',
    (event) => {
      const kind = (event as CustomEvent<{ kind?: unknown } | null>).detail?.kind
      if (typeof kind === 'string' && kind) noteRecordChange(kind)
    },
    { capture: true, signal },
  )
  let posted = false
  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target as Element | null
      const method = event.submitter?.getAttribute('formmethod') ?? form?.getAttribute?.('method')
      posted =
        !event.defaultPrevented &&
        method?.toLowerCase() === 'post' &&
        ACCOUNTING_PATH.test(document.location.pathname)
    },
    { signal },
  )
  // The page is left only once the server has answered the form.
  document.defaultView?.addEventListener(
    'pagehide',
    () => {
      if (posted) noteRecordChange(ACCOUNTING_CHANGE)
      posted = false
    },
    { signal },
  )
}
