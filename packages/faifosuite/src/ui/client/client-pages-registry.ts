// What the client pages of one document share: which pages there are, what the shell shows, the words they
// brought and the question about a draft. It is small on purpose: every document of the shell starts it at
// once, while the pages themselves may come later (later-pages.ts).
import type { BrowserBehaviorContext } from '@faifoapp/ketjs'
import { attachRouter, type Route } from '@faifoapp/ketjs-view'
import type { Messages } from '@faifoapp/ketjs-view/i18n'
import { CLIENT_PAGES } from './client-routes.ts'
import { askLayersFirst, whileDraftHeld } from './leave-guard.ts'
import { announceContextChange } from './working-context.ts'

export type MountedRoute = Route

/** What the shell shows while the next page is being opened. */
type Shown = {
  url: URL
  language: string
  /**
   * Whether the visit under way goes to an entry of history. `accept` needs it and is not told the mode;
   * a loader reads the mode it is given.
   */
  history: boolean
}

/** What the client pages of one document share, whichever bundle each of them came in. */
export type Registry = {
  /** One list per module: `opensInClient` asks them, since the shell tells nobody which pages it routes. */
  modules: Set<readonly MountedRoute[]>
  shown: Shown
  /** The words the pages have brought, by language: a frame says what its page will say. */
  words: Record<string, Messages[string]>
  /** The link of a list's row pressed last: the page it opens is called so until its answer names it. */
  pressed?: { path: string; name: string }
  /** The modules whose pages come later load a few at a time: how many do now, and who waits for a turn. */
  loading: number
  waiting: (() => void)[]
  /** Stops following the document. */
  detach: () => void
}

const CONTEXT_PATH = '/admin/context'

// A deployment composes many modules: FaifoSuite's come in one bundle graph and its own in others, each with
// a router and a copy of this file. What their pages share (the scope on screen, the words, the question
// about a draft) is therefore on the document they all run in, under a name every copy knows.
const REGISTRY: typeof CLIENT_PAGES = CLIENT_PAGES
type RegistryHolder = { [REGISTRY]?: Registry }

/**
 * Whether this document is the company picker or was opened from it. Its form works without a client, so the
 * company may have changed while no script ran that could tell the other tabs. The server answers the form
 * with the picker again, and a reader who leaves that one early too arrives with it as the referrer.
 */
const followsContextForm = ({ location, referrer }: Document): boolean =>
  [location.href, referrer].some((href) => href && new URL(href).pathname === CONTEXT_PATH)

/** Start what the client pages of this document share. It belongs to the document, not to the module that came first. */
const attach = (context: BrowserBehaviorContext): Registry => {
  const lifetime = new AbortController()
  const { document } = context
  const registry: Registry = {
    modules: new Set(),
    shown: {
      url: new URL(document.location.href),
      language: document.documentElement.lang,
      history: false,
    },
    words: {},
    loading: 0,
    waiting: [],
    detach: () => lifetime.abort(),
  }
  document.addEventListener(
    'click',
    ({ target }) => {
      const row = target instanceof Element ? target.closest('[data-ui="ft-row"]') : null
      const link = row && (target as Element).closest<HTMLAnchorElement>('a[href]')
      const name = link?.textContent.trim()
      if (link) registry.pressed = name ? { path: link.pathname, name } : undefined
    },
    { capture: true, signal: lifetime.signal },
  )
  document.addEventListener(
    'ket:navigation-start',
    (event) => {
      registry.shown.history = (event as CustomEvent<{ mode: string }>).detail.mode === 'pop'
    },
    { signal: lifetime.signal },
  )
  document.addEventListener(
    'ket:navigation-complete',
    () => {
      const url = new URL(document.location.href)
      const language = url.searchParams.get('lang') ?? registry.shown.language
      registry.shown = { ...registry.shown, url, language }
      registry.pressed = undefined
    },
    { signal: lifetime.signal },
  )
  if (followsContextForm(document)) announceContextChange()
  // The page is left only once the server has answered its form, so the session has changed by then.
  // A visit that changed nothing costs a page being read elsewhere one more read.
  document.defaultView?.addEventListener(
    'pagehide',
    () => {
      if (document.location.pathname === CONTEXT_PATH) announceContextChange()
    },
    { signal: lifetime.signal },
  )
  askLayersFirst(document, lifetime.signal)
  // One guard for every bundle: a draft is asked about once, whichever router opens the next page.
  attachRouter(
    {
      registerRouter: (router) => context.navigation.registerRouter!(whileDraftHeld(document, router)),
    },
    { lifetime: lifetime.signal, outlet: () => null, routes: [] },
  )
  return registry
}

export const registryOf = (context: BrowserBehaviorContext): Registry =>
  ((context.document as unknown as RegistryHolder)[REGISTRY] ??= attach(context))

/**
 * Adds one module's pages. The first to join starts what the pages of the document share, and the last one
 * to leave stops it, from whichever bundle they come. Leaving a second time answers false.
 */
export const joinRegistry = (
  context: BrowserBehaviorContext,
  routes: readonly MountedRoute[],
): (() => boolean) => {
  const registry = registryOf(context)
  registry.modules.add(routes)
  return () => {
    if (!registry.modules.delete(routes)) return false
    if (!registry.modules.size) {
      registry.detach()
      delete (context.document as unknown as RegistryHolder)[REGISTRY]
    }
    return true
  }
}
