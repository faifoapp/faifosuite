import { DRAWN_COMPANY_CHECK, DRAWN_COMPANY_HEADER, isCompanyRefusal } from '../drawn-company.ts'
import { drawnCompanyMessages } from './drawn-company-messages.ts'
import { draftHeld, releaseDrafts } from './leave-guard.ts'
import { confirmNativeDraft } from './native-draft-confirm.tsx'
import { contextChanges, settleAnswers } from './working-context.ts'

/** Said to the document when a form did not leave after all, so what was typed keeps its protection. */
export const SUBMIT_REFUSED = 'faifosuite:submit-refused'

/** The company the shell on screen was drawn for; it is replaced together with the page. */
export const drawnCompany = (): string | null =>
  typeof document === 'undefined'
    ? null
    : (document.querySelector<HTMLElement>('[data-working-company]')?.dataset.workingCompany ?? null)

/** What the server says of the session: the company it works in now, and how the shell names it. */
type SessionCompany = { company: string; companyName: string | null; branchName: string | null }

// Several bundles run in one document, each with its own copy of this file: they share what is known.
const SESSION = Symbol.for('faifosuite.session-company')
type Known = {
  /** The change of company the shell on screen was drawn after. */
  drawnAt: number
  /** The company of the session after a later change. */
  later?: { changes: number; answer: Promise<SessionCompany | null> }
}
const known = (): Known => {
  const holder = document as unknown as { [SESSION]?: Known }
  return (holder[SESSION] ??= { drawnAt: contextChanges() })
}

/** The shell was drawn again, from an answer given after that many changes of company. */
export const shellDrawn = (changes: number): void => {
  known().drawnAt = changes
}

/** Whether something on screen was opened before, whose words belong to the company before. */
const layerOpen = (): boolean =>
  [...document.querySelectorAll('dialog[open], [aria-modal="true"]')].some(
    (layer) => layer.getClientRects().length > 0,
  )

const nameShell = ({ company, companyName, branchName }: SessionCompany): void => {
  const name = companyName ?? company
  const label = [name, branchName].filter(Boolean).join(' · ')
  for (const viewer of document.querySelectorAll<HTMLElement>('[data-ui="page-context-viewer"]')) {
    if (viewer.dataset.workingCompany !== undefined) viewer.dataset.workingCompany = company
    viewer.title = label
    viewer.setAttribute('aria-label', label)
    const words = { 'page-context-company': name, 'page-context-branch': branchName ?? '' }
    for (const [part, text] of Object.entries(words)) {
      const shown = viewer.querySelector(`[data-ui="${part}"]`)
      if (shown) shown.textContent = text
    }
  }
  for (const shown of document.querySelectorAll('[data-ui="viewer-company"]')) shown.textContent = label
}

/**
 * A page that stays open reads on after another tab changed the company, and what it then shows is the new
 * company's. The shell follows, by name too, so what is written from there is not refused. While something
 * typed or a layer is open it keeps the company before: a form filled in for that one must still be refused.
 */
const followAnswer =
  (send: typeof fetch, lifetime: AbortSignal) =>
  async (changes: number): Promise<void> => {
    const state = known()
    if (lifetime.aborted || changes === state.drawnAt || drawnCompany() === null) return
    if (state.later?.changes !== changes) {
      const answer = send
        .call(window, DRAWN_COMPANY_CHECK + window.location.search, {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
          signal: lifetime,
        })
        .then(async (response) => (response.ok ? ((await response.json()) as SessionCompany) : null))
        // Without a word of the company the shell stays as it is, and the server refuses what is not its own.
        .catch(() => null)
      state.later = { changes, answer }
    }
    const asked = state.later
    const session = await asked.answer
    if (!session?.company) {
      if (state.later === asked) state.later = undefined
      return
    }
    if (contextChanges() !== changes || state.drawnAt === changes) return
    if (draftHeld(document) || layerOpen()) return
    nameShell(session)
    state.drawnAt = changes
  }

/** The header naming that company, for a sender that holds one drawn earlier than the shell on screen. */
export const drawnCompanyHeader = (company: string | null | undefined): Record<string, string> =>
  company ? { [DRAWN_COMPANY_HEADER]: encodeURIComponent(company) } : {}

/** What the reader is told, in the language of the page. */
export const companyWords = () => {
  const locale = new URL(document.location.href).searchParams.get('lang') ?? document.documentElement.lang
  return drawnCompanyMessages[locale.startsWith('en') ? 'en' : 'vi']
}

/** The refusal in a line, for a form that shows its own errors. */
export const companyRefusalMessage = (): string => companyWords().inline

const refused = new WeakSet<Response>()
/** Whether this answer was refused, and the reader has been told. */
export const refusedForCompany = (response: Response): boolean => refused.has(response)

/**
 * Names the company on screen in everything the page writes, and tells the reader when the server refuses
 * it. `fetch` is wrapped because the writers are many, in many bundles, and each new one has to be covered
 * without knowing of this. A sender that names a company itself, even an empty one, is left as it is.
 *
 * Returns the same `fetch` for what the reader sent just now: its refusal is always told.
 */
export const installDrawnCompany = (document: Document, lifetime: AbortSignal): typeof fetch => {
  const window = document.defaultView
  if (!window) return fetch
  const send = window.fetch
  shellDrawn(contextChanges())
  settleAnswers(followAnswer(send, lifetime))

  let asked = false
  const tell = (own: boolean) => {
    // A page may write by itself, again and again. After the first time only the reader's own act asks.
    if (!own && asked && window.navigator.userActivation?.isActive === false) return
    asked = true
    const text = companyWords()
    void confirmNativeDraft(document, text.message, lifetime, {
      title: text.title,
      keep: text.stay,
      accept: text.reload,
      variant: 'primary',
    }).then((reload) => {
      if (!reload) return
      releaseDrafts(document)
      window.location.reload()
    })
  }

  const write = async (...[input, init, own = false]: [...Parameters<typeof fetch>, boolean?]) => {
    const request = input instanceof Request ? input : null
    const method = (init?.method ?? request?.method ?? 'GET').toUpperCase()
    if (method === 'GET' || method === 'HEAD') return send.call(window, input, init)
    if (new URL(request?.url ?? String(input), document.baseURI).origin !== window.location.origin)
      return send.call(window, input, init)
    const headers = new Headers(init?.headers ?? request?.headers)
    if (!headers.has(DRAWN_COMPANY_HEADER)) {
      const company = drawnCompany()
      if (!company) return send.call(window, input, init)
      headers.set(DRAWN_COMPANY_HEADER, encodeURIComponent(company))
    }
    const response = await send.call(window, input, { ...init, headers })
    if (response.status !== 409) return response
    const payload: unknown = await response
      .clone()
      .json()
      .catch(() => null)
    if (isCompanyRefusal(response.status, payload)) {
      refused.add(response)
      tell(own)
    }
    return response
  }
  const guarded: typeof fetch = (input, init) => write(input, init)
  window.fetch = guarded
  lifetime.addEventListener('abort', () => {
    if (window.fetch === guarded) window.fetch = send
  })
  return (input, init) => write(input, init, true)
}
