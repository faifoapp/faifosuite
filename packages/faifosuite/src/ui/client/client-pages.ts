import type { BrowserBehavior, BrowserBehaviorContext } from '@faifoapp/ketjs'
import {
  defineRoute,
  defineRouter,
  html,
  openDocument,
  redirect,
  renderToString,
  trustedMarkup,
} from '@faifoapp/ketjs-view'
import type { RouteOutcome } from '@faifoapp/ketjs-view'
import { translator } from '@faifoapp/ketjs-view/i18n'
import { joinRegistry, registryOf, type MountedRoute, type Registry } from './client-pages-registry.ts'
import { suiteApplications } from '../application-switcher.ts'
import {
  followSkeletons,
  framePieces,
  loadFrameIslands,
  mountOverPieces,
  pageFrameMarkup,
  slotOf,
} from './page-frame.ts'
import {
  CLIENT_PAGE_HEADER,
  CLIENT_PAGE_VERSION,
  type ClientPageFrameOf,
  type ClientPagePayload,
  type ClientPageView,
} from '../client-page.ts'
import { SCOPE_KEYS, sameScope, sameScopeValue } from '../scope.ts'
import { shellDrawn } from './drawn-company.ts'
import { contextChanges } from './working-context.ts'

const outlet = 'backend.content'
const fragmentsType = 'text/vnd.ket.fragments+html'

/** A page's own content, and what of the frame it stands in can stay. */
type Drawn = { body: string; pieces: ReturnType<typeof framePieces> | undefined }

/**
 * One page the client may open. With `frame`, the page's own view stands there from the click on, instead
 * of a line saying it loads. `except` names the server addresses the pattern also matches but that answer
 * something else than a page of the client: a read, a command, a page the server still draws. A file is a
 * `clientPageDownload` before the page.
 */
export const clientPageRoute =
  <Data>(
    path: string,
    view: ClientPageView<Data>,
    { except = [], frame }: { except?: readonly string[]; frame?: ClientPageFrameOf<Data> } = {},
  ) =>
  (shell: BrowserBehaviorContext, registry: () => Registry): MountedRoute => {
    let last: Data | undefined
    return defineRoute({
      path,
      accept: ({ url }) => {
        const { url: source, language, history } = registry().shown
        return (
          url.origin === source.origin &&
          !except.includes(url.pathname) &&
          SCOPE_KEYS.every((key) => {
            if (sameScopeValue(url, source, key)) return true
            const named = url.searchParams.getAll(key)
            // The answer to a history entry without a language is checked against the shown one.
            if (!named.length) return !history || key === 'lang'
            return key === 'lang' && !source.searchParams.has(key) && named.join() === language
          })
        )
      },
      loading: ({ url }) => {
        if (frame) {
          const lang = url.searchParams.get('lang') ?? registry().shown.language
          const words = { ...frame.words, [lang]: { ...frame.words[lang], ...registry().words[lang] } }
          const translate = translator(words, lang, { fallback: 'vi' })
          const { pressed, shown } = registry()
          const name = !shown.history && pressed?.path === url.pathname ? pressed.name : undefined
          // The router has kept the list's place for Back by now, and moves the page only once it is read.
          if (name && frame.topFromRow) shell.document.defaultView?.scrollTo(0, 0)
          const markup = renderToString(
            view(translate, { navigation: true }, frame.data(translate, url, last, name)),
          )
          const drawn = pageFrameMarkup(shell.document, markup, lang)
          followSkeletons(shell.document)
          loadFrameIslands(shell.document, drawn)
          return html`${trustedMarkup(drawn)}`
        }
        return html`<p role="status">${shell.document.documentElement.lang === 'en' ? 'Loading…' : 'Đang tải…'}</p>`
      },
      error: () =>
        html`<p role="alert">
          ${shell.document.documentElement.lang === 'en' ? 'Could not load the page.' : 'Không tải được trang.'}
          <a data-ket-reload href=${shell.document.location.href}
            >${shell.document.documentElement.lang === 'en' ? 'Reload' : 'Tải lại'}</a
          >
        </p>`,
      load: async function load(context): Promise<Drawn | RouteOutcome> {
        const { url, signal, mode } = context
        const { url: source, language } = registry().shown
        let target = new URL(url)
        // A link that names no scope keeps the shown one; a history entry already says what it showed.
        if (mode !== 'pop')
          for (const key of SCOPE_KEYS) {
            if (target.searchParams.has(key)) continue
            for (const value of source.searchParams.getAll(key)) target.searchParams.append(key, value)
          }
        // The address says what is shown, so a refresh, a copied link and the next page keep the scope.
        if (target.href !== url.href) shell.navigation.replace(target.href)
        const changes = contextChanges()
        const response = await fetch(target, {
          credentials: 'same-origin',
          headers: { accept: 'application/json', [CLIENT_PAGE_HEADER]: CLIENT_PAGE_VERSION },
          signal,
        })
        const build = response.headers.get('x-ket-build')
        const refused = response.status >= 400 && response.status < 500
        const landed = response.redirected ? new URL(response.url) : target
        // A redirect may lead out of the client's pages, to the login for one, or to another scope.
        const left =
          response.redirected &&
          (!response.headers.get('content-type')?.startsWith('application/json') ||
            !sameScope(landed, target))
        if (refused || left || build !== shell.document.documentElement.dataset.ketBuild)
          return openDocument(landed)
        if (!response.ok) throw new Error(`Page request failed (${response.status})`)
        if (response.redirected) {
          signal.throwIfAborted()
          if (landed.pathname !== target.pathname) {
            // An old link: the page it names has a view of its own, so its route opens it. The answer's
            // address never carries the anchor, such as the row a list is returned to.
            landed.hash ||= target.hash
            return redirect(landed)
          }
          // The same page under its full address, such as a list that applies the reader's default filter.
          landed.hash = target.hash
          target = landed
          shell.navigation.replace(target.href)
        }
        const {
          locale,
          messages,
          frame: pageFrame,
          data,
        } = (await response.json()) as ClientPagePayload<Data>
        // The session may work in another company by now, and this answer was read for the one before.
        if (contextChanges() !== changes) {
          signal.throwIfAborted()
          return load(context)
        }
        if (!target.searchParams.has('lang') && locale !== language) return openDocument(target)
        // The rail and the sidebar's heading are drawn with the document, not by a fragment: a page of
        // another app, reached from inside this one, needs a document of its own. A page that names no
        // app is Sales', as its document is drawn.
        const lit = shell.document
          .querySelector('[data-ui="app-switcher-item"][data-active="true"]')
          ?.getAttribute('data-app-id')
        if (lit && (pageFrame.app ?? 'sales') !== lit) return openDocument(target)
        const translate = translator(messages, locale, { fallback: 'vi' })
        const known = registry().words
        for (const [lang, words] of Object.entries(messages)) known[lang] = { ...known[lang], ...words }
        last = data
        const template = shell.document.createElement('template')
        const extras = Object.fromEntries(
          Object.entries(pageFrame.extras).map(([name, markup]) => [name, html`${trustedMarkup(markup)}`]),
        )
        const applications = suiteApplications(
          pageFrame.menu ?? [],
          translate,
          pageFrame.app,
          [],
          pageFrame.brandImage,
        )
        template.innerHTML = renderToString(
          view(translate, { ...pageFrame, applications, extras, navigation: true }, data),
        )
        const fragments = template.content.querySelector('ket-fragments')
        const content = slotOf(template, outlet)
        if (!fragments || !content) throw new Error('Client page does not provide the backend outlet')
        content.remove()
        // The router mounts islands into empty hosts; only a server document is hydrated. A host that kept
        // its first render would show it twice: the loading words beside the rows, say.
        for (const host of content.content.querySelectorAll('[data-island]')) host.replaceChildren()
        // Keep chrome and island definitions in sync through the shell's normal reconciliation API.
        await shell.navigation.apply(
          new Response(fragments.outerHTML, {
            headers: { 'content-type': fragmentsType, 'x-ket-build': build },
          }),
          { signal },
        )
        shellDrawn(changes)
        // An answer nobody waits for any more must not touch the frame of the page after it.
        signal.throwIfAborted()
        const slot = frame ? shell.document.querySelector(`[data-ket-slot="${outlet}"]`) : null
        return { body: content.innerHTML, pieces: slot ? framePieces(slot) : undefined }
      },
      view: ({ body, pieces }) => ({
        view: () => html`${trustedMarkup(body)}`,
        mount: ({ root }) => pieces && mountOverPieces(root as unknown as Element, pieces),
      }),
    })
  }

/**
 * An address under a client page that answers a file: the browser fetches it once and the page stays.
 * A module lists these in its client-downloads.ts, which the build also gives to the shell before the pages.
 */
export const clientPageDownload = (path: string): ClientPage => {
  const route = defineRoute({ path, download: true })
  return () => route
}

/** One page as a module declares it; its bundle's router mounts it. */
export type ClientPage = (shell: BrowserBehaviorContext, registry: () => Registry) => MountedRoute

/**
 * Let the client open these pages. A module exports the result as a browser behavior with a router of its
 * own; leaving takes back only the module's pages. The first one starts what the pages of the document
 * share and the last one to leave stops it, from whichever bundle they come. A path nobody registered is
 * answered by the shell's HTML fragment.
 */
export const clientPages =
  (pages: readonly ClientPage[], ready?: string): BrowserBehavior =>
  (context) => {
    const registry = registryOf(context)
    const routes = pages.map((page) => page(context, () => registry))
    const leave = joinRegistry(context, routes)
    const stop = defineRouter({ outlet, routes })(context)
    const root = context.document.documentElement
    if (ready) root.setAttribute(ready, '')
    return () => {
      if (!leave()) return
      stop()
      if (ready) root.removeAttribute(ready)
    }
  }
