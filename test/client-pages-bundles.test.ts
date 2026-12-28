// One document, several bundle graphs: FaifoSuite's browser entries are one graph and a deployment's own
// modules are others, each with its own copy of the client-page registry and a router of its own.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import type { BrowserBehavior } from '@faifoapp/ketjs'

const suite = fileURLToPath(new URL('../', import.meta.url)).replace(/\.build\/$/, '')
const source = join(suite, 'packages/faifosuite/src')
const view = import.meta.resolve('@faifoapp/ketjs-view')
const words = import.meta.resolve('@faifoapp/ketjs-view/i18n')

/** A module of its own graph with one page, built the way the app builds its browser entries. */
const bundle = async (folder: string, name: string, path: string) => {
  const outfile = join(folder, `${name}.mjs`)
  const { metafile } = await build({
    stdin: {
      contents: `import { clientPageDownload, clientPageRoute, clientPages, rowListFrame, rowListIslands, rowListLabels } from './client-pages.ts'
        import * as kit from './ui/page-kit.ts'
        import { opensInClient } from './ui/client/client-routes.ts'
        export { opensInClient }
        export const parts = [rowListFrame, rowListIslands, rowListLabels, kit]
        export const pages = clientPages([clientPageDownload('${path}/export'), clientPageRoute('${path}', () => { throw new Error('not drawn') })], 'data-${name}')`,
      resolveDir: source,
      loader: 'ts',
    },
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    jsxImportSource: '@faifoapp/ketjs-view',
    metafile: true,
    logLevel: 'silent',
    plugins: [
      {
        name: 'shared-view',
        setup(build) {
          build.onResolve({ filter: /^@faifoapp\/ketjs-view/ }, ({ path }) => ({
            path:
              path === '@faifoapp/ketjs-view'
                ? view
                : path.endsWith('/i18n')
                  ? words
                  : import.meta.resolve(path),
            external: true,
          }))
        },
      },
    ],
  })
  const server = Object.keys(metafile.inputs).filter((file) => /@faifoapp\/ketjs\/|node:/.test(file))
  assert.deepEqual(server, [], 'the browser entries bring no server code')
  return (await import(pathToFileURL(outfile).href)) as {
    pages: BrowserBehavior
    opensInClient: (href: string) => boolean
  }
}

/** A document whose shell, like the real one, asks each router in the order they came. */
const shell = ({ path = '/admin/sales?lang=vi', referrer = '' } = {}) => {
  const attributes = new Set<string>()
  const outlet = { isConnected: true, getAttribute: () => 'backend.content' }
  const listeners = { added: 0 }
  const target = () => {
    const events = new EventTarget()
    const add = events.addEventListener.bind(events)
    events.addEventListener = (type: string, listener: never, options: AddEventListenerOptions) => {
      listeners.added++
      options.signal?.addEventListener('abort', () => listeners.added--)
      add(type, listener, options)
    }
    return events
  }
  const document = Object.assign(target(), {
    location: new URL(path, 'http://ket.local'),
    referrer,
    documentElement: Object.assign(target(), {
      lang: 'vi',
      setAttribute: (name: string) => attributes.add(name),
      removeAttribute: (name: string) => attributes.delete(name),
    }),
    querySelectorAll: () => [outlet],
  })
  type Router = { resolve: (url: URL) => unknown }
  const routers = new Set<Router>()
  const navigation = {
    registerRouter: (router: Router) => {
      routers.add(router)
      return () => {
        routers.delete(router)
      }
    },
  }
  return {
    attributes,
    listeners,
    routers: () => routers.size,
    /** Runs what reads the page's own globals. */
    during: <T>(ask: () => T): T => {
      const globals = { document, location: document.location }
      const kept = Object.keys(globals).map(
        (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
      )
      for (const [name, value] of Object.entries(globals))
        Object.defineProperty(globalThis, name, { value, configurable: true })
      try {
        return ask()
      } finally {
        for (const [name, own] of kept)
          if (own) Object.defineProperty(globalThis, name, own)
          else Reflect.deleteProperty(globalThis, name)
      }
    },
    open: (behavior: BrowserBehavior) =>
      behavior({
        document,
        navigation,
        lifetime: new AbortController().signal,
      } as never) as () => void,
    opens: (path: string) =>
      [...routers].some((router) => router.resolve(new URL(`${path}?lang=vi`, document.location.href))),
  }
}

test('client pages of two bundle graphs share one document, and each takes back only its own', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'client-pages-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const [first, second] = await Promise.all([
    bundle(folder, 'first', '/admin/sales/tags'),
    bundle(folder, 'second', '/admin/pos/operations'),
  ])
  assert.notEqual(first.pages, second.pages)
  for (const [one, other, kept, gone] of [
    [first, second, '/admin/pos/operations', '/admin/sales/tags'],
    [second, first, '/admin/sales/tags', '/admin/pos/operations'],
  ] as const) {
    const page = shell()
    const leave = page.open(one.pages)
    const listeners = page.listeners.added
    const leaveOther = page.open(other.pages)
    assert.equal(page.routers(), 3, 'a router each, and one that asks about drafts for both')
    assert.equal(page.listeners.added, listeners, 'the second module adds no handler of its own')
    assert.ok(page.opens(kept) && page.opens(gone))
    assert.equal(page.opens('/admin/purchase'), false, 'a path nobody has goes to the shell')
    for (const { opensInClient } of [first, second]) {
      const inClient = (path: string) => page.during(() => opensInClient(`${path}?lang=vi`))
      assert.ok(inClient(kept) && inClient(gone), 'either bundle knows the pages of both')
      assert.equal(inClient(`${kept}/export`), false, "a file is the browser's to fetch")
    }
    leave()
    assert.equal(page.opens(gone), false)
    assert.ok(page.opens(kept), 'the module that came second outlives the one that came first')
    assert.equal(page.attributes.size, 1)
    leave()
    assert.ok(page.opens(kept), 'leaving twice takes nothing more')
    leaveOther()
    assert.equal(page.opens(kept), false)
    assert.equal(page.listeners.added, 0, 'the last one to leave stops what they share')
    assert.equal(page.routers(), 0)
    assert.equal(page.attributes.size, 0)
    const back = page.open(one.pages)
    assert.equal(page.routers(), 2, 'a module that comes back starts it again')
    assert.ok(page.opens(gone))
    back()
  }
  const [a, b] = [shell(), shell()]
  const leave = a.open(first.pages)
  assert.equal(b.opens('/admin/sales/tags'), false, 'another document has a registry of its own')
  leave()
})

test('the company picker, and a page opened from it, tell the other tabs once as their client starts', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'client-pages-'))
  const own = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  t.after(async () => {
    if (own) Object.defineProperty(globalThis, 'localStorage', own)
    else Reflect.deleteProperty(globalThis, 'localStorage')
    await rm(folder, { recursive: true, force: true })
  })
  const written: string[] = []
  Object.defineProperty(globalThis, 'localStorage', {
    value: { setItem: (key: string) => written.push(key) },
    configurable: true,
  })
  const [first, second] = await Promise.all([
    bundle(folder, 'first', '/admin/sales/tags'),
    bundle(folder, 'second', '/admin/pos/operations'),
  ])
  for (const [path, referrer, told] of [
    ['/admin/context?lang=vi', '', 1],
    ['/admin/context?lang=vi', 'http://ket.local/admin/context?lang=vi', 1],
    ['/admin/sales?lang=vi', 'http://ket.local/admin/context?lang=vi', 1],
    ['/admin/sales?lang=vi', 'http://ket.local/admin/purchase?next=/admin/context', 0],
    ['/admin/sales?lang=vi', '', 0],
  ] as const) {
    written.length = 0
    const page = shell({ path, referrer })
    const leave = [first, second].map(({ pages }) => page.open(pages))
    assert.deepEqual(written, Array(told).fill('faifosuite:context'), `${path} from ${referrer || 'nowhere'}`)
    for (const stop of leave) stop()
  }
})
