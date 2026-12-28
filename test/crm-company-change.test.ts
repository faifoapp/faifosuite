// The CRM pages read again when another tab changes the company: the answer given for
// the company before is neither drawn nor kept, also when the read that follows fails.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import * as view from '@faifoapp/ketjs-view'
import { createListStore } from '../packages/faifosuite/src/modules/crm_backend/list/store.ts'
import type { CrmListProps } from '../packages/faifosuite/src/modules/crm_backend/list/types.ts'
import { createScreenStore } from '../packages/faifosuite/src/modules/crm_backend/sales/shared/screen-store.ts'
import { createProgressStore } from '../packages/faifosuite/src/modules/crm_backend/screens/import-batch/store.ts'
import type { SalesPageProps } from '../packages/faifosuite/src/modules/crm_backend/sales/shared/types.ts'
import { changeCompany } from './helpers/change-company.ts'

const later = () => new Promise((resolve) => setTimeout(resolve, 10))

type Asked = { body: Record<string, string>; answer: (value: unknown, status?: number) => void }

/** A page whose reads wait until the test answers them, each once. */
const page = (t: TestContext, address: string) => {
  const asked: Asked[] = []
  const fetch = (_path: string, init: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const { signal } = init
      const refuse = () => reject(new DOMException('Aborted', 'AbortError'))
      if (signal?.aborted) return refuse()
      signal?.addEventListener('abort', refuse, { once: true })
      asked.push({
        body: JSON.parse(String(init.body)),
        answer: (value, status = 200) =>
          resolve(Response.json(status === 200 ? { ok: true, value } : { ok: false }, { status })),
      })
    })
  const globals: Record<string, unknown> = {
    document: Object.assign(new EventTarget(), { documentElement: { lang: 'vi' } }),
    window: new EventTarget(),
    location: new URL(address),
    history: { state: null, pushState() {}, replaceState() {} },
    fetch,
  }
  const kept = Object.keys(globals).map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  )
  for (const [name, value] of Object.entries(globals))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  const lifetime = new AbortController()
  t.after(async () => {
    lifetime.abort()
    await later()
    for (const [name, own] of kept)
      if (own) Object.defineProperty(globalThis, name, own)
      else Reflect.deleteProperty(globalThis, name)
  })
  /** The reads not answered yet that were not aborted either. */
  const next = async () => {
    await later()
    const one = asked.shift()
    assert.ok(one, 'the page reads')
    return one
  }
  return { asked, next, lifetime: lifetime.signal }
}

const LIST = '/admin/crm/tags'
const rowsOf = (company: string, href: string) => ({
  href,
  rows: [{ id: company, name: company, detailHref: '' }],
  total: 1,
  page: 1,
  pageSize: 25,
  pages: 1,
})
const openList = (lifetime: AbortSignal) => {
  const store = createListStore({
    key: 'list',
    read: '/admin/crm/collection/read',
    href: LIST,
    params: { search: 'q', page: { name: 'page', by: 'page' }, filters: [], overlay: [], pin: [] },
    initial: rowsOf('A', LIST),
  } as unknown as CrmListProps)
  store.attach(lifetime)
  // The rows island reads the answer for as long as it is on the page.
  const stop = view.effect(() => void store.answer())
  lifetime.addEventListener('abort', () => {
    stop()
    store.dispose()
  })
  return { store, shown: () => store.answer()?.rows.map((row) => row.id) ?? [] }
}

test('a CRM list never shows the answer of the company before', async (t) => {
  const { next, lifetime } = page(t, `http://ket.local${LIST}`)
  const { store, shown } = openList(lifetime)
  store.navigate(`${LIST}?q=x`)
  const overtaken = await next()
  assert.deepEqual(shown(), ['A'], 'the rows of the last query stay while the next ones load')
  changeCompany()
  overtaken.answer(rowsOf('A late', `${LIST}?q=x`))
  const again = await next()
  assert.deepEqual(shown(), [], 'the rows of company A left with it')
  again.answer(rowsOf('B', `${LIST}?q=x`))
  await later()
  assert.deepEqual(shown(), ['B'])
})

test('a CRM list keeps nothing of the company before, on the way back or after a failed read', async (t) => {
  const { next, lifetime } = page(t, `http://ket.local${LIST}`)
  const { store, shown } = openList(lifetime)
  store.navigate(`${LIST}?q=x`)
  ;(await next()).answer(rowsOf('A x', `${LIST}?q=x`))
  await later()
  assert.deepEqual(shown(), ['A x'])
  changeCompany()
  store.navigate(LIST)
  const back = await next()
  assert.deepEqual(shown(), [], 'the first query was read for company A')
  back.answer(null, 500)
  await later()
  assert.deepEqual(shown(), [])
  assert.equal(store.phase(), 'failed')
  store.retry()
  ;(await next()).answer(rowsOf('B', LIST))
  await later()
  assert.deepEqual(shown(), ['B'])
})

test('a CRM list read before shows at once and is read again, once, for the company in force', async (t) => {
  const { asked, next, lifetime } = page(t, `http://ket.local${LIST}`)
  const { store, shown } = openList(lifetime)
  store.navigate(`${LIST}?q=x`)
  ;(await next()).answer(rowsOf('A x', `${LIST}?q=x`))
  await later()
  store.navigate(LIST)
  assert.deepEqual(shown(), ['A'], 'the first query is still held')
  ;(await next()).answer(rowsOf('A now', LIST))
  await later()
  assert.deepEqual(shown(), ['A now'], 'what others changed since is on screen')
  assert.equal(asked.length, 0)
  changeCompany()
  store.navigate(`${LIST}?q=x`)
  assert.deepEqual(shown(), [], 'a query held for company A is not shown for company B')
  const one = await next()
  assert.equal(one.body.href, `${LIST}?q=x`)
  assert.equal(asked.length, 0, 'only the address moved to is read')
  one.answer(rowsOf('B x', `${LIST}?q=x`))
  await later()
  assert.deepEqual(shown(), ['B x'])
})

const QUERY = 'screen=overview'
const salesProps = () =>
  ({
    key: 'sales',
    screen: 'overview',
    query: QUERY,
    lang: 'vi',
    model: { screen: 'overview', mark: 'A' },
    labels: {},
  }) as unknown as SalesPageProps

test('a sales screen drops the model of the company before instead of falling back to it', async (t) => {
  const { next, lifetime } = page(t, `http://ket.local/admin/crm/sales?${QUERY}`)
  const store = createScreenStore(salesProps())
  store.attach(lifetime)
  const stop = view.effect(() => void store.reading.data())
  lifetime.addEventListener('abort', () => {
    stop()
    store.dispose()
  })
  const mark = () => (store.model() as unknown as { mark: string }).mark
  void store.refresh()
  const overtaken = await next()
  changeCompany()
  overtaken.answer({ mark: 'A late' })
  const again = await next()
  assert.notEqual(mark(), 'A late')
  assert.equal(store.vacant(), true, 'nothing on the page may be drawn from company A')
  again.answer(null, 500)
  await later()
  assert.equal(store.vacant(), true, 'also when the new company could not be read')
  assert.equal(store.failure(), 500)
  void store.refresh()
  ;(await next()).answer({ mark: 'B' })
  await later()
  assert.equal(mark(), 'B')
  assert.equal(store.vacant(), false)
})

test('a sales screen that moves after the company changed holds nothing of the one before', async (t) => {
  const { asked, next, lifetime } = page(t, `http://ket.local/admin/crm/sales?${QUERY}`)
  const store = createScreenStore(salesProps())
  store.attach(lifetime)
  const listKey = (query: string) => ['crm.sales.list', query] as const
  store.also(listKey)
  const rows = store.mirror.read({
    key: () => listKey(store.address()),
    load: async ([, query], { signal }) => store.read('/rows', { rows: query }, signal),
    parse: (raw) => raw as { mark: string },
    keepPrevious: true,
  })
  const stops = [view.effect(() => void store.reading.data()), view.effect(() => void rows.data())]
  lifetime.addEventListener('abort', () => {
    for (const stop of stops) stop()
    rows.dispose()
    store.dispose()
  })
  const answerBoth = async (mark: string) => {
    ;(await next()).answer({ mark })
    ;(await next()).answer({ mark })
    await later()
    assert.equal(asked.length, 0, 'the model and the rows are read once each')
  }
  const mark = () => (store.model() as unknown as { mark: string }).mark
  ;(await next()).answer({ mark: 'A' })
  await later()
  store.show('screen=overview&q=x')
  await answerBoth('A x')
  store.show(QUERY)
  assert.equal(rows.data()?.mark, 'A', 'the rows read before show at once')
  await answerBoth('A now')
  assert.equal(mark(), 'A now')
  assert.equal(rows.data()?.mark, 'A now')
  changeCompany()
  store.show('screen=overview&q=x')
  assert.equal(store.vacant(), true)
  assert.equal(rows.data(), undefined)
  await answerBoth('B x')
  assert.equal(mark(), 'B x')
  assert.equal(rows.data()?.mark, 'B x')
})

test('the progress of a batch leaves with its company, also when the new company does not know it', async (t) => {
  const asked: ((response: Response) => void)[] = []
  const { lifetime } = page(t, 'http://ket.local/admin/crm/imports/1')
  Object.assign(document, { getElementById: () => null, querySelector: () => null })
  globalThis.fetch = () => new Promise<Response>((resolve) => asked.push(resolve))
  const batchOf = (cursor: number) =>
    Response.json({
      batch: {
        state: 'running',
        version: 1,
        cursor,
        total: 100,
        counts: {},
        updatedAt: new Date().toISOString(),
      },
      clock: Date.now(),
    })
  const initial = { state: 'running', version: 1, cursor: 42, total: 100, counts: {}, stalled: false }
  const store = createProgressStore('/admin/crm/imports/1/status', initial)
  let shown: number | undefined
  const stop = view.effect(() => {
    shown = store.progress()?.cursor
  })
  store.attach(lifetime)
  lifetime.addEventListener('abort', stop)
  const read = async () => {
    for (let waited = 0; !asked.length && waited < 400; waited++) await later()
    const answer = asked.shift()
    assert.ok(answer, 'the progress is read')
    return answer
  }
  assert.equal(shown, 42)
  const overtaken = await read()
  changeCompany()
  overtaken(batchOf(43))
  const refused = await read()
  assert.equal(shown, undefined, 'the progress of company A left with it')
  refused(new Response(null, { status: 404 }))
  await later()
  assert.equal(shown, undefined, 'and does not come back after a refusal')
  ;(await read())(batchOf(50))
  await later()
  assert.equal(shown, 50, 'back in its company the batch goes on')
})
