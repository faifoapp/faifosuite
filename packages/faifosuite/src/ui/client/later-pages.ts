// The client pages of a module, loaded after the page the reader opened.
//
// A document of the shell mounts one behavior per module, and each brought the views of all its pages: on
// Commerce 150 files before the list that was asked for could read its rows. The build puts this in their
// place (tools/later-pages.mjs). The modules load a few at a time, each once the browser is idle or the reader
// presses something: all at once, they would hold every connection while a link the reader has just followed
// waits for its own files. A link followed before its module is here is answered by the shell's HTML
// fragment, as for every page no module routes: a list must not make its rows wait for them. A file is no
// page, so the addresses that answer one are known from the start: the shell would ask for it as a fragment
// and the browser once more.
import type { BrowserBehavior } from '@faifoapp/ketjs'
import { defineRoute, type RouterAdapter } from '@faifoapp/ketjs-view'
import { joinRegistry, registryOf } from './client-pages-registry.ts'

/** The reader waits no longer than this for a browser that is never idle. */
const IDLE_WITHIN = 2000
const PRESSES = ['pointerdown', 'keydown']
/** The shell marks the document while it opens a page; the files of that page come first. */
const NAVIGATING = 'data-ket-navigating'
const LOOK_AGAIN = 100
/** Modules loading together: one after another they took twice as long to be ready, and all held every connection. */
const AT_ONCE = 3

/** Resolves when the browser has time, or the reader presses something first, or the page is left. */
const idle = (document: Document, lifetime: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    const over = new AbortController()
    const done = () => {
      over.abort()
      resolve()
    }
    if (lifetime.aborted) return done()
    lifetime.addEventListener('abort', done, { signal: over.signal })
    onPress(document, done, over.signal)
    if (typeof requestIdleCallback === 'function') {
      const waiting = requestIdleCallback(done, { timeout: IDLE_WITHIN })
      over.signal.addEventListener('abort', () => cancelIdleCallback(waiting))
    } else {
      const waiting = setTimeout(done, IDLE_WITHIN / 10)
      over.signal.addEventListener('abort', () => clearTimeout(waiting))
    }
  })

const onPress = (document: Document, run: () => void, signal: AbortSignal) => {
  for (const type of PRESSES) document.addEventListener(type, run, { capture: true, passive: true, signal })
}

export const laterPages =
  (load: () => Promise<BrowserBehavior>, downloads: readonly string[] = []): BrowserBehavior =>
  (context) => {
    const { document, navigation } = context
    const lifetime = new AbortController()
    const { signal } = lifetime
    // The draft's question and the news of another company start with the document, pages or not.
    const registry = registryOf(context)
    const leave = joinRegistry(context, [])
    const routers: RouterAdapter[] = []
    const files = downloads.map((path) => defineRoute({ path, download: true }))
    // KetJS asks the routers in the order the behaviors are declared: this one keeps the module's place.
    const unregister = navigation.registerRouter!({
      resolve: (url) => {
        for (const router of routers) {
          const visit = router.resolve(url)
          if (visit) return visit
        }
      },
      download: (url) =>
        files.some((file) => file.match(url)) || routers.some((router) => router.download?.(url)),
    })
    const registerRouter = (router: RouterAdapter) => {
      routers.push(router)
      return () => {
        routers.splice(routers.indexOf(router), 1)
      }
    }

    let stop: ReturnType<BrowserBehavior>
    const join = async () => {
      while (registry.loading >= AT_ONCE) await new Promise<void>((resolve) => registry.waiting.push(resolve))
      registry.loading++
      try {
        await idle(document, signal)
        while (!signal.aborted && document.documentElement.hasAttribute(NAVIGATING))
          await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN))
        if (signal.aborted) return
        const pages = await load()
        if (!signal.aborted) stop = pages({ ...context, navigation: { ...navigation, registerRouter } })
      } catch (error) {
        console.error('client pages did not load', error)
        // The next press tries again; until then the server answers these pages.
        const again = new AbortController()
        const retry = () => {
          again.abort()
          void join()
        }
        onPress(document, retry, AbortSignal.any([signal, again.signal]))
      } finally {
        registry.loading--
        registry.waiting.shift()?.()
      }
    }
    void join()
    return () => {
      lifetime.abort()
      if (typeof stop === 'function') stop()
      unregister()
      leave()
    }
  }
