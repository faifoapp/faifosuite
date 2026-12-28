// The small entry that stands for a module's client pages until the browser has time for them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { BrowserBehavior } from '@faifoapp/ketjs'
import { laterPages } from '../packages/faifosuite/src/ui/client/later-pages.ts'
import { laterPagesEntry } from '../tools/later-pages.mjs'

type Router = { resolve: (url: URL) => unknown; download?: (url: URL) => boolean }

/** A document whose browser is never idle by itself. */
const shell = (t: { after: (end: () => void) => void }) => {
  const idle = new Map<number, () => void>()
  let asked = 0
  const given = globalThis as { requestIdleCallback?: unknown; cancelIdleCallback?: unknown }
  const before = [given.requestIdleCallback, given.cancelIdleCallback]
  given.requestIdleCallback = (run: () => void) => {
    idle.set(++asked, run)
    return asked
  }
  given.cancelIdleCallback = (id: number) => idle.delete(id)
  t.after(() => {
    ;[given.requestIdleCallback, given.cancelIdleCallback] = before
  })
  let navigating = false
  const document = Object.assign(new EventTarget(), {
    location: new URL('http://ket.local/admin/stock?lang=vi'),
    referrer: '',
    documentElement: { lang: 'vi', hasAttribute: () => navigating },
    querySelectorAll: () => [],
  })
  const routers = new Set<Router>()
  const navigation = {
    registerRouter: (router: Router) => {
      routers.add(router)
      return () => routers.delete(router)
    },
  }
  return {
    document: document as unknown as Document,
    idle: () => {
      const waiting = [...idle.values()]
      idle.clear()
      for (const run of waiting) run()
    },
    routers: () => routers.size,
    navigate: (under: boolean) => {
      navigating = under
    },
    open: (behavior: BrowserBehavior) =>
      behavior({ document, navigation, lifetime: new AbortController().signal } as never) as () => void,
    downloads: (path: string) =>
      [...routers].some((router) => router.download?.(new URL(path, 'http://ket.local'))),
    opens: (path: string) => [...routers].some((router) => router.resolve(new URL(path, 'http://ket.local'))),
  }
}

/** Pages for one address, and how often they were asked for and left. */
const module = (path: string) => {
  const seen = { loads: 0, left: 0 }
  const pages: BrowserBehavior = ({ navigation }) => {
    const unregister = navigation.registerRouter!({
      resolve: (url: URL) => (url.pathname === path ? ({} as never) : undefined),
    } as never)
    return () => {
      seen.left++
      unregister()
    }
  }
  const load = async () => {
    seen.loads++
    return pages
  }
  return { seen, load }
}

const settled = () => new Promise((resolve) => setImmediate(resolve))

test('the pages come when the browser is idle, and answer from the place of their module', async (t) => {
  const page = shell(t)
  const { seen, load } = module('/admin/stock')
  const leave = page.open(laterPages(load))
  const routers = page.routers()
  assert.equal(seen.loads, 0)
  assert.equal(page.opens('/admin/stock'), false, 'until then the server answers the page')
  await settled()
  page.idle()
  await settled()
  assert.equal(page.opens('/admin/stock'), true)
  assert.equal(page.routers(), routers, 'the shell sees the router it was given first')
  leave()
  assert.equal(seen.left, 1)
  assert.equal(page.routers(), 0)
})

test('an address that answers a file is known before the pages come', (t) => {
  const page = shell(t)
  const { seen, load } = module('/admin/stock')
  const leave = page.open(laterPages(load, ['/admin/stock/export']))
  assert.equal(page.downloads('/admin/stock/export?lang=vi'), true)
  assert.equal(page.downloads('/admin/stock'), false)
  assert.equal(seen.loads, 0)
  leave()
})

test('the first press loads them, once', async (t) => {
  const page = shell(t)
  const { seen, load } = module('/admin/stock')
  const leave = page.open(laterPages(load))
  await settled()
  page.document.dispatchEvent(new Event('pointerdown'))
  page.document.dispatchEvent(new Event('keydown'))
  page.idle()
  await settled()
  assert.equal(seen.loads, 1)
  leave()
})

test('a page being opened gets the connections first', async (t) => {
  const page = shell(t)
  const { seen, load } = module('/admin/stock')
  const leave = page.open(laterPages(load))
  await settled()
  page.navigate(true)
  page.idle()
  await settled()
  assert.equal(seen.loads, 0)
  page.navigate(false)
  await new Promise((resolve) => setTimeout(resolve, 150))
  assert.equal(seen.loads, 1)
  leave()
})

test('modules load three at a time, and one that is slow or gone holds nobody for good', async (t) => {
  const page = shell(t)
  const modules = ['/a', '/b', '/c', '/d', '/e'].map(module)
  const loads = () => modules.map(({ seen }) => seen.loads)
  let arrived = () => {}
  const slow = async () => {
    const pages = await modules[0]!.load()
    await new Promise<void>((resolve) => {
      arrived = resolve
    })
    return pages
  }
  const [first, ...others] = modules
  assert.ok(first)
  const leave = [slow, ...others.map(({ load }) => load)].map((load) => page.open(laterPages(load)))
  await settled()
  leave[3]!()
  page.idle()
  await settled()
  assert.deepEqual(loads(), [1, 1, 1, 0, 0], 'the others wait for a turn')
  page.idle()
  await settled()
  assert.deepEqual(
    loads(),
    [1, 1, 1, 0, 1],
    'a slow one keeps only its own turn, and one that left is passed over',
  )
  assert.equal(page.opens('/a'), false)
  arrived()
  await settled()
  assert.equal(page.opens('/a'), true)
  for (const index of [0, 1, 2, 4]) leave[index]!()
  assert.equal(page.routers(), 0)
})

test('pages that arrive after the module left are not started, and a failed load is tried again', async (t) => {
  const page = shell(t)
  const gone = module('/admin/stock')
  const leave = page.open(laterPages(gone.load))
  await settled()
  page.idle()
  leave()
  await settled()
  assert.equal(page.opens('/admin/stock'), false)
  assert.equal(page.routers(), 0)

  const failures = t.mock.method(console, 'error', () => {})
  const { load } = module('/admin/stock')
  let failed = false
  const stop = page.open(
    laterPages(() => {
      if (failed) return load()
      failed = true
      return Promise.reject(new Error('offline'))
    }),
  )
  await settled()
  page.idle()
  await settled()
  assert.equal(failures.mock.callCount(), 1)
  page.document.dispatchEvent(new Event('pointerdown'))
  await settled()
  page.idle()
  await settled()
  assert.equal(page.opens('/admin/stock'), true)
  stop()
})

test('the generated entry loads what the page entry declares and keeps what it re-exports', () => {
  const entry = laterPagesEntry({
    text: [
      "import { clientPages } from './x.ts'",
      "export { formSessions } from './session.ts'",
      'export const stockClientPages = clientPages([])',
    ].join('\n'),
    runtime: '/later-pages.ts',
    pages: './pages.mjs',
    beside: (specifier) => `/module/${specifier.slice(2)}`,
  })
  assert.match(entry, /export \{ formSessions \} from "\/module\/session\.ts"/)
  assert.match(
    entry,
    /export const stockClientPages = laterPages\(\(\) => import\("\.\/pages\.mjs"\)\.then\(\(pages\) => pages\.stockClientPages\)\)/,
  )
  const files = (text: string) =>
    laterPagesEntry({
      text: `${text}\nexport const stockClientPages = clientPages([...downloads.map(clientPageDownload)])`,
      runtime: '/later-pages.ts',
      pages: './pages.mjs',
      beside: (specifier) => `/module/${specifier.slice(2)}`,
    })
  const known = files("import { downloads } from './client-downloads.ts'")
  assert.match(known, /import \{ downloads \} from "\/module\/client-downloads\.ts"/)
  assert.match(known, /pages\.stockClientPages\), downloads\)/)
  assert.throws(() => files(''), /client-downloads\.ts/)
  assert.throws(() => laterPagesEntry({ text: '', runtime: '', pages: 'none', beside: (at) => at }), /none/)
})
