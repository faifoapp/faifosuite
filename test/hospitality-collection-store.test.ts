import { hospitalityRecordBack } from '../packages/faifosuite/src/modules/hospitality_core/screens/scoped-href.ts'
import {
  collectionCell,
  collectionCellHref,
  collectionPager,
  collectionRecordHref,
  collectionReplacementHref,
  isHospitalityCollectionNavigation,
} from '../packages/faifosuite/src/modules/hospitality_core/collections/view.tsx'
import { renderToString } from '@faifoapp/ketjs-view'
import type { HospitalityCollectionProps } from '../packages/faifosuite/src/modules/hospitality_core/collections/view.tsx'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPagedCollectionStore } from '../packages/faifosuite/src/ui/client/paged-collection-store.ts'
import { announceContextChange } from '../packages/faifosuite/src/ui/client/working-context.ts'
import { changeCompany } from './helpers/change-company.ts'
import { typedHistory } from '../packages/faifosuite/src/ui/client/typed-history.ts'
import type {
  CollectionBrowser,
  CollectionPage,
  CollectionQuery,
} from '../packages/faifosuite/src/ui/client/paged-collection-store.ts'

const query: CollectionQuery = {
  q: '',
  state: 'all',
  sort: 'name',
  direction: 'asc',
  propertyId: null,
  roomTypeId: null,
  floorId: null,
  from: null,
  to: null,
  page: 1,
  pageSize: 25,
}
const answer = (q: CollectionQuery, id: string): CollectionPage => ({
  query: q,
  total: 1,
  page: 1,
  pages: 1,
  rows: [{ id }],
  counts: { state: { all: 1 } },
  isEmpty: false,
})
const response = (value: CollectionPage) =>
  new Response(JSON.stringify({ ok: true, value }), { headers: { 'content-type': 'application/json' } })
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

test('Hospitality collection store is render-pure until mounted', async () => {
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query,
    href: () => '/rooms',
    announce: () => 'one result',
  })
  await store.load()
  assert.equal(store.value(), null)
  assert.equal(store.phase(), 'loading')
  store.dispose()
})

test('Hospitality collection store ignores a late answer even when a server ignores abort', async () => {
  const pending: Array<{
    query: CollectionQuery
    signal: AbortSignal
    resolve: (response: Response) => void
  }> = []
  const history: string[] = []
  const browser: CollectionBrowser = {
    href: () => 'http://localhost/rooms',
    online: () => true,
    fetch: (_input, init) =>
      new Promise((resolve) =>
        pending.push({ query: JSON.parse(String(init?.body)), signal: init?.signal as AbortSignal, resolve }),
      ),
    push: (href) => history.push(href),
    replace: (href) => history.push(`replace:${href}`),
  }
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query,
    href: (q) => `/rooms?q=${q.q}`,
    announce: (page) => String(page.total),
    browser,
  })
  try {
    const first = store.load()
    store.navigate({ ...query, q: 'new' })
    assert.equal(pending[0]!.signal.aborted, true)
    pending[1]!.resolve(response(answer(pending[1]!.query, 'new')))
    await tick()
    pending[0]!.resolve(response(answer(pending[0]!.query, 'old')))
    await first
    assert.equal(store.value()?.rows[0]?.id, 'new')
    assert.equal(store.query().q, 'new')
    assert.deepEqual(history, ['/rooms?q=new'])
  } finally {
    store.dispose()
  }
})

test('a list drops the rows of the company before when another tab changes it', async (t) => {
  const window = new EventTarget()
  const names = ['document', 'addEventListener', 'localStorage'] as const
  const kept = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  t.after(() => {
    for (const [name, own] of kept)
      if (own) Object.defineProperty(globalThis, name, own)
      else Reflect.deleteProperty(globalThis, name)
  })
  const stand = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  stand('document', {})
  stand('addEventListener', window.addEventListener.bind(window))
  // The other tab writes; this one hears of it.
  stand('localStorage', {
    setItem: (key: string) => window.dispatchEvent(Object.assign(new Event('storage'), { key })),
  })

  let company = 'one'
  let requests = 0
  let hold: Promise<void> | undefined
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query,
    href: () => '/rooms',
    announce: () => '',
    browser: {
      href: () => 'http://localhost/rooms',
      online: () => true,
      fetch: async () => {
        requests++
        const given = response(answer(query, company))
        await hold
        return given
      },
      push: () => {},
      replace: () => {},
    },
  })
  const change = (name: string) => {
    company = name
    announceContextChange()
  }
  try {
    await store.load()
    const again = store.load()
    assert.equal(store.value()?.rows[0]?.id, 'one', 'the same company is answered from memory')
    await again
    assert.equal(requests, 2, 'and read again behind it')
    change('two')
    await store.load()
    assert.equal(store.value()?.rows[0]?.id, 'two')
    assert.equal(requests, 3)

    let release = () => {}
    hold = new Promise((resolve) => (release = resolve))
    const late = store.load(true)
    change('three')
    release()
    await late
    assert.equal(store.value()?.rows[0]?.id, 'three')
    assert.equal(requests, 5, 'the answer given for the company before is read once more')
  } finally {
    store.dispose()
  }
})

test('a list shows no row of the company before while it reads again, nor after that read fails', async (t) => {
  const own = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { value: {}, configurable: true })
  t.after(() => {
    if (own) Object.defineProperty(globalThis, 'document', own)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  const pending: Array<{ resolve: (response: Response) => void; reject: (error: Error) => void }> = []
  let online = true
  const store = createPagedCollectionStore({
    source: '/_ket/fn/sale.customers',
    rows: '#rooms-results',
    query,
    href: () => '/customers',
    announce: () => '',
    browser: {
      href: () => 'http://localhost/customers',
      online: () => online,
      fetch: () => new Promise((resolve, reject) => pending.push({ resolve, reject })),
      push: () => {},
      replace: () => {},
    },
  })
  const answered = async (id: string) => {
    pending.shift()!.resolve(response(answer(query, id)))
    await tick()
  }
  const shown = () => [store.phase(), store.value()?.rows[0]?.id ?? null]
  try {
    void store.load()
    await answered('customer-A')
    assert.deepEqual(shown(), ['ready', 'customer-A'])

    // Changed before the read.
    changeCompany()
    void store.load()
    assert.deepEqual(shown(), ['loading', null])
    online = false
    pending.shift()!.reject(new Error('offline'))
    await tick()
    assert.deepEqual(shown(), ['offline', null])
    online = true
    void store.load()
    await answered('customer-B')
    assert.deepEqual(shown(), ['ready', 'customer-B'])

    // Changed during the read: its answer is dropped, and so are the rows still on screen.
    void store.load(true)
    assert.deepEqual(shown(), ['loading', 'customer-B'], 'the same company keeps its rows')
    changeCompany()
    await answered('customer-B')
    assert.deepEqual(shown(), ['loading', null])
    await answered('customer-C')
    assert.deepEqual(shown(), ['ready', 'customer-C'])

    // Changed during a read that fails.
    void store.load(true)
    changeCompany()
    pending.shift()!.reject(new Error('failed'))
    await tick()
    assert.deepEqual(shown(), ['failed', null])
  } finally {
    store.dispose()
  }
})

test('Hospitality collection store clears retained data and cache on permission denial, including non-JSON errors', async () => {
  let requests = 0
  const browser: CollectionBrowser = {
    href: () => 'http://localhost/rooms',
    online: () => true,
    fetch: async () =>
      ++requests === 1 ? response(answer(query, 'private')) : new Response('Forbidden', { status: 403 }),
    push: () => {},
    replace: () => {},
  }
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query,
    href: () => '/rooms',
    announce: () => '',
    browser,
  })
  try {
    await store.load()
    assert.equal(store.value()?.rows[0]?.id, 'private')
    await store.load(true)
    assert.equal(store.phase(), 'denied')
    assert.equal(store.value(), null)
    await store.load()
    assert.equal(requests, 3, 'the previously authorized result cannot be recovered from cache')
  } finally {
    store.dispose()
  }
})

test('a list holds the rows of an earlier query, and shows a page seen before while it reads it again', async () => {
  const names = new Map([
    ['', 'first'],
    ['a', 'match'],
  ])
  let refuse = false
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query,
    href: (q) => `/rooms?q=${q.q}`,
    announce: () => '',
    browser: {
      href: () => 'http://localhost/rooms',
      online: () => true,
      fetch: async (_input, init) => {
        const asked = JSON.parse(String(init?.body)) as CollectionQuery
        return refuse ? new Response('{}', { status: 500 }) : response(answer(asked, names.get(asked.q)!))
      },
      push: () => {},
      replace: () => {},
    },
  })
  const row = () => store.value()?.rows[0]?.id
  try {
    assert.equal(store.stale(), false, 'there is no row to hold yet')
    await store.load()
    assert.equal(store.stale(), false)
    store.asking(1)
    assert.equal(store.stale(), true, 'the bar is asking the server for the next query')
    store.asking(-1)
    store.navigate({ ...query, q: 'a' })
    assert.deepEqual([row(), store.stale()], ['first', true])
    await tick()
    assert.deepEqual([row(), store.stale()], ['match', false])

    names.set('', 'renamed by someone else')
    store.navigate(query)
    assert.deepEqual([row(), store.stale(), store.phase()], ['first', false, 'loading'])
    await tick()
    assert.deepEqual([row(), store.phase()], ['renamed by someone else', 'ready'])

    refuse = true
    store.navigate({ ...query, q: 'b' })
    await tick()
    assert.deepEqual([store.phase(), store.stale()], ['failed', true], 'a failed read leaves them held')
  } finally {
    store.dispose()
  }
})

test('Hospitality collection store uses replace for an applied page clamp and never writes history for popstate', async () => {
  const history: string[] = []
  const browser: CollectionBrowser = {
    href: () => 'http://localhost/rooms?page=99',
    online: () => true,
    fetch: async (_input, init) => response(answer({ ...JSON.parse(String(init?.body)), page: 1 }, 'room')),
    push: (href) => history.push(`push:${href}`),
    replace: (href) => history.push(`replace:${href}`),
  }
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query: { ...query, page: 99 },
    href: (q) => `/rooms?page=${q.page}`,
    announce: () => '',
    browser,
  })
  try {
    await store.load()
    assert.deepEqual(history, ['replace:/rooms?page=1'])
    history.length = 0
    store.navigate(query, 'none')
    await tick()
    assert.deepEqual(history, [])
  } finally {
    store.dispose()
  }
})

test('A collection store reads the entry Back returns to itself, with the rows it kept, and leaves others to the shell', async () => {
  const document = new EventTarget()
  const location = { href: 'http://localhost/before' }
  const names = ['document', 'location'] as const
  const kept = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name))
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true })
  Object.defineProperty(globalThis, 'location', { value: location, configurable: true })
  const reads: string[] = []
  const lifetime = new AbortController()
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query,
    href: (q) => `/rooms?company=a${q.q ? `&q=${q.q}` : ''}`,
    announce: () => '',
    browser: {
      href: () => location.href,
      online: () => true,
      fetch: async (_input, init) => {
        const asked = JSON.parse(String(init?.body)) as CollectionQuery
        reads.push(asked.q)
        return response(answer(asked, `room ${asked.q}`))
      },
      push: (href) => (location.href = `http://localhost${href}`),
      replace: () => {},
    },
  })
  /** Whether the list took the entry from the shell. */
  const back = (path: string) => {
    location.href = `http://localhost${path}`
    return !document.dispatchEvent(new CustomEvent('ket:popstate', { cancelable: true }))
  }
  try {
    // The shell mounts a list before it writes its address.
    store.followHistory(lifetime.signal, (url) => ({ ...query, q: url.searchParams.get('q') ?? '' }))
    location.href = 'http://localhost/rooms?company=a'
    document.dispatchEvent(new Event('ket:navigation-complete'))
    await store.load()
    store.navigate({ ...query, q: 'LX' })
    await tick()
    store.navigate({ ...query, q: 'LX-AO' })
    await tick()
    reads.length = 0
    assert.equal(back('/rooms?company=a&q=LX'), true)
    assert.deepEqual(store.value()?.rows, [{ id: 'room LX' }], 'the rows kept are on screen at once')
    await tick()
    assert.deepEqual(reads, ['LX'], 'and are read again')
    assert.equal(back('/rooms?company=b&q=LX'), false, 'another company')
    assert.equal(back('/rooms?company=a&create=1'), false, 'a dialog over the list')
    assert.equal(back('/rooms?company=a'), false, 'the way back from it, which the shell closes')
    assert.equal(back('/other?company=a'), false, 'another page')
    lifetime.abort()
    assert.equal(back('/rooms?company=a'), false, 'a list that is gone')
  } finally {
    lifetime.abort()
    store.dispose()
    names.forEach((name, index) => {
      const before = kept[index]
      if (before) Object.defineProperty(globalThis, name, before)
      else Reflect.deleteProperty(globalThis, name)
    })
  }
})

test('A collection store drops what it was reading or about to read when Back shows another company', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const flush = () => new Promise<void>((resolve) => setImmediate(resolve))
  const document = new EventTarget()
  const location = { href: 'http://localhost/rooms?company=a' }
  const names = ['document', 'location'] as const
  const kept = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name))
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true })
  Object.defineProperty(globalThis, 'location', { value: location, configurable: true })
  const pending: Array<{ query: CollectionQuery; signal: AbortSignal; answer: () => void }> = []
  const lifetime = new AbortController()
  const make = () =>
    createPagedCollectionStore({
      source: '/_ket/fn/hospitality_core.searchRooms',
      rows: '#rooms-results',
      query,
      href: (q) => `/rooms?company=a${q.q ? `&q=${q.q}` : ''}${q.page > 1 ? `&page=${q.page}` : ''}`,
      announce: () => '',
      browser: {
        href: () => location.href,
        online: () => true,
        // A server that answers although the read was dropped, with the last page there is.
        fetch: (_input, init) =>
          new Promise((resolve) => {
            const asked = JSON.parse(String(init?.body)) as CollectionQuery
            pending.push({
              query: asked,
              signal: init!.signal!,
              answer: () => resolve(response(answer({ ...asked, page: 1 }, 'room'))),
            })
          }),
        push: (href) => (location.href = `http://localhost${href}`),
        replace: (href) => (location.href = `http://localhost${href}`),
      },
    })
  const other = 'http://localhost/rooms?company=b&q=Chi'
  const back = () => {
    location.href = other
    return !document.dispatchEvent(new CustomEvent('ket:popstate', { cancelable: true }))
  }
  const store = make()
  const unheard = make()
  try {
    store.followHistory(lifetime.signal, (url) => ({ ...query, q: url.searchParams.get('q') ?? '' }))
    store.navigate({ ...query, q: 'LX', page: 2 })
    await flush()
    assert.equal(pending.length, 1)
    assert.equal(back(), false, 'the shell opens the other company')
    assert.equal(pending[0]!.signal.aborted, true, 'the read is dropped')
    pending[0]!.answer()
    await flush()
    assert.equal(location.href, other)
    assert.equal(store.value(), null)

    location.href = 'http://localhost/rooms?company=a'
    store.search('LX')
    assert.equal(back(), false)
    t.mock.timers.tick(250)
    await flush()
    assert.equal(pending.length, 1, 'words not searched yet are dropped too')

    // A list that follows history by itself is held by the address alone.
    location.href = 'http://localhost/rooms?company=a'
    unheard.navigate({ ...query, q: 'LX', page: 2 })
    await flush()
    location.href = other
    pending[1]!.answer()
    await flush()
    assert.equal(location.href, other)
  } finally {
    lifetime.abort()
    store.dispose()
    unheard.dispose()
    names.forEach((name, index) => {
      const before = kept[index]
      if (before) Object.defineProperty(globalThis, name, before)
      else Reflect.deleteProperty(globalThis, name)
    })
  }
})

test('A collection store gives one history entry to one address, typed, submitted or submitted again', async () => {
  const entries = ['http://localhost/rooms?lang=vi&q=']
  const browser: CollectionBrowser = {
    href: () => entries.at(-1)!,
    online: () => true,
    fetch: async (_input, init) => response(answer(JSON.parse(String(init?.body)), 'room')),
    push: (href) => entries.push(new URL(href, 'http://localhost').href),
    replace: (href) => {
      entries[entries.length - 1] = new URL(href, 'http://localhost').href
    },
  }
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query,
    // The other parameter order: the same address all the same.
    href: (q) => `/rooms?q=${q.q}&lang=vi`,
    announce: () => '',
    browser,
  })
  try {
    store.search('a')
    store.navigate({ ...query, q: 'a' })
    await tick()
    store.navigate({ ...query, q: 'a' })
    await tick()
    assert.deepEqual(entries, ['http://localhost/rooms?lang=vi&q=', 'http://localhost/rooms?q=a&lang=vi'])
    store.navigate({ ...query, q: 'b' })
    assert.equal(entries.length, 3, 'another address still gets its own entry')
  } finally {
    store.dispose()
  }
})

test('A collection store keeps the search shown when more words are typed after it', async () => {
  const entries = ['http://localhost/rooms?q=LX']
  const browser: CollectionBrowser = {
    href: () => entries.at(-1)!,
    online: () => true,
    fetch: async (_input, init) => response(answer(JSON.parse(String(init?.body)), 'room')),
    push: (href) => entries.push(new URL(href, 'http://localhost').href),
    replace: (href) => {
      entries[entries.length - 1] = new URL(href, 'http://localhost').href
    },
  }
  const store = createPagedCollectionStore({
    source: '/_ket/fn/hospitality_core.searchRooms',
    rows: '#rooms-results',
    query: { ...query, q: 'LX' },
    // As the lists do: the address carries the text without the spaces around it.
    href: (q) => `/rooms?${new URLSearchParams({ q: q.q.trim() })}`,
    announce: () => '',
    browser,
  })
  const shown = () => entries.map((href) => new URL(href).searchParams.get('q'))
  try {
    // The space alone is the address already shown; the word after it is the new search.
    for (const text of ['LX ', 'LX A', 'LX AO', 'LX AO ', 'LX AO 0', 'LX AO 01']) store.search(text)
    assert.deepEqual(shown(), ['LX', 'LX AO 01'])
    // A search submitted in between ends the burst: the next words are a search of their own.
    assert.equal(
      store.navigate({ ...query, q: 'LX AO 01' }),
      false,
      'the address already shown adds no entry',
    )
    for (const text of ['LX AO 01 ', 'LX AO 01 X']) store.search(text)
    assert.deepEqual(shown(), ['LX', 'LX AO 01', 'LX AO 01 X'])
    // A pause long enough to read does not end the run: the words after it are the same search.
    store.search('LX AO 01 X Y')
    await new Promise((resolve) => setTimeout(resolve, 300))
    store.search('LX AO 01 X YZ')
    store.navigate({ ...query, q: 'LX AO 01 X YZ' })
    assert.deepEqual(shown(), ['LX', 'LX AO 01', 'LX AO 01 X YZ'])
    // Back ends it.
    entries.pop()
    store.navigate({ ...query, q: 'LX AO 01' }, 'none')
    store.search('LX AO 01 Z')
    assert.deepEqual(shown(), ['LX', 'LX AO 01', 'LX AO 01 Z'])
    assert.equal(store.navigate({ ...query, q: 'B' }), true)
    assert.equal(store.navigate({ ...query, q: 'C' }, 'replace'), false)
  } finally {
    store.dispose()
  }
})

test('A list search bar gives one history entry to one run of typing', () => {
  const entries = ['']
  const typed = typedHistory()
  /** The bar asks; the result is its answer, which moves the list. */
  const ask = (q: string, filters: string[] = [], source: 'typing' | 'submit' | 'filter' = 'filter') => {
    const move = typed.ask({ filters, groupBy: [], customFilters: [], favoriteId: null }, source)
    return () =>
      move((history) => {
        const added = history === 'push' && entries.at(-1) !== q
        if (added) entries.push(q)
        else entries[entries.length - 1] = q
        return added
      })
  }
  const type = (q: string, filters?: string[]) => ask(q, filters, 'typing')
  const enter = (q: string, filters?: string[]) => ask(q, filters, 'submit')
  for (const text of ['L', 'LX']) type(text)()
  assert.deepEqual(entries, ['', 'LX'])
  // Enter leaves the text in the field and ends the run; pressed again it adds nothing.
  enter('LX')()
  enter('LX')()
  // The space before the next word asks for the address already shown.
  for (const text of ['LX', 'LX A', 'LX AO']) type(text)()
  enter('LX AO')()
  assert.deepEqual(entries, ['', 'LX', 'LX AO'])
  // A submit whose request the next key dropped has ended the run all the same.
  type('B')()
  enter('B')
  type('BC')()
  assert.deepEqual(entries, ['', 'LX', 'LX AO', 'B', 'BC'])
  // Enter before the pause asks for the whole text of the run, so it takes over the run's entry.
  enter('BCD')()
  assert.deepEqual(entries.slice(4), ['BCD'])
  // A filter is a step of its own, and so are the words typed after it and after Back.
  ask('BCD done', ['state:done'])()
  for (const text of ['0', '01']) type(text, ['state:done'])()
  assert.deepEqual(entries.slice(4), ['BCD', 'BCD done', '01'])
  typed.end()
  for (const text of ['02', '023']) type(text)()
  assert.deepEqual(entries.slice(4), ['BCD', 'BCD done', '01', '023'])
  // An answer that comes after the reader followed a link or went Back must not move the list again.
  const late = type('0234')
  typed.end()
  late()
  assert.deepEqual(entries.slice(4), ['BCD', 'BCD done', '01', '023'])
  enter('0234')()
  assert.deepEqual(entries.slice(4), ['BCD', 'BCD done', '01', '023', '0234'])
})

test('Hospitality hydration accepts canonical object key order without dropping an open record URL', async () => {
  const writes: string[] = []
  const canonicalQuery = Object.fromEntries(
    Object.entries(query).sort(([a], [b]) => a.localeCompare(b)),
  ) as CollectionQuery
  const browser: CollectionBrowser = {
    href: () => 'https://hotel.test/rooms?record=hospitality.room:new',
    online: () => true,
    push: (href) => writes.push(href),
    replace: (href) => writes.push(href),
    fetch: async () => response(answer(query, 'one')),
  }
  const store = createPagedCollectionStore({
    source: '/read',
    rows: '#rooms-results',
    query: canonicalQuery,
    href: () => '/rooms',
    announce: () => 'one',
    browser,
  })
  await store.load()
  assert.equal(store.phase(), 'ready')
  assert.deepEqual(writes, [], 'serialization order is not an applied query correction')
  store.dispose()
})

test('Hospitality collection rows prioritize the native record owner while retaining filters, scope and legacy identifiers', () => {
  const props: HospitalityCollectionProps = {
    key: 'billing-rules',
    id: 'billing-rules',
    source: '/_ket/fn/hospitality_billing.searchChargeRules',
    path: '/admin/hospitality/billing/rules?company=one&branches=west&lang=vi',
    recordPath: '/admin/hospitality/billing/rules',
    recordParam: 'rule',
    recordIdField: 'chargeType',
    recordQuery: { create: '1' },
    recordKind: 'hospitality.billingRule',
    createHref: null,
    query,
    defaultSort: 'name',
    lang: 'vi',
    allowed: true,
    columns: [],
    states: [],
    properties: [],
    words: {},
  }
  const filtered = { ...query, q: 'invoice', page: 3 }
  const link = new URL(
    collectionRecordHref(props, filtered, { id: 'rule-company-one-room', chargeType: 'room' }),
    'http://collection.local',
  )
  assert.equal(link.searchParams.get('record'), 'hospitality.billingRule:room')
  assert.equal(link.searchParams.get('rule'), null)
  assert.equal(link.searchParams.get('create'), null)
  assert.equal(link.searchParams.get('company'), 'one')
  assert.equal(link.searchParams.get('branches'), 'west')
  assert.equal(link.searchParams.get('q'), 'invoice')
  assert.equal(link.searchParams.get('page'), '3')
  const legacy = new URL(
    collectionRecordHref({ ...props, recordKind: undefined }, filtered, {
      id: 'ignored',
      chargeType: 'room',
    }),
    'http://collection.local',
  )
  assert.equal(legacy.searchParams.get('rule'), 'room')
  assert.equal(legacy.searchParams.get('create'), '1')
  const legacyBack = new URL(legacy.searchParams.get('returnTo')!, legacy)
  assert.equal(legacyBack.searchParams.get('page'), '3')
  assert.equal(legacyBack.hash, '#row=ignored')
})

const rulesProps: HospitalityCollectionProps = {
  key: 'billing-rules',
  id: 'billing-rules',
  source: '/read',
  path: '/admin/hospitality/billing/rules',
  recordPath: '/admin/hospitality/billing/rules',
  createHref: null,
  query,
  defaultSort: 'attention',
  lang: 'vi',
  allowed: true,
  columns: [],
  states: [],
  properties: [],
  words: {
    'empty.income': 'Theo mặc định',
    'empty.tax.true': 'Không tính thuế',
    'empty.tax.false': 'Chưa xác nhận',
    'state.incomplete': 'Cần thiết lập',
  },
}

test('Hospitality calendar-date cells never invent an arrival time or shift the day across timezones', () => {
  const column = { key: 'arrival', field: 'arrival', label: 'Arrival', kind: 'date' as const }
  for (const lang of ['vi', 'en'] as const)
    for (const timezone of ['America/Los_Angeles', 'Pacific/Kiritimati']) {
      const props = { ...rulesProps, lang, words: { ...rulesProps.words, timezone } }
      const output = renderToString(collectionCell(props, query, column, { arrival: '2026-10-20' }) as never)
      const expected = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'vi-VN', {
        dateStyle: 'short',
        timeZone: 'UTC',
      }).format(new Date('2026-10-20T00:00:00Z'))
      assert.ok(output.includes(expected))
      assert.doesNotMatch(output, /\d{2}:\d{2}/)
    }
  const timestamp = '2026-10-20T12:34:00Z'
  const zone = 'America/Los_Angeles'
  const props = { ...rulesProps, lang: 'en' as const, words: { ...rulesProps.words, timezone: zone } }
  const output = renderToString(collectionCell(props, query, column, { arrival: timestamp }) as never)
  const expected = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: zone,
  }).format(new Date(timestamp))
  assert.ok(output.includes(expected), 'actual instants still include the property-local time')
})

test('Hospitality collection cells name what an empty value means and tone a state by its value', () => {
  // HOS-DEC-034: an account left to its default, a tax not answered and no tax at all read differently.
  const props = rulesProps
  const cell = (column: Parameters<typeof collectionCell>[2], row: Record<string, unknown>) =>
    renderToString(collectionCell(props, query, column, row) as never)
  const income = { key: 'income', field: 'incomeAccount', label: 'Account' }
  const tax = { key: 'tax', field: 'tax', label: 'Tax', emptyField: 'taxExempt' }
  assert.match(cell(income, { incomeAccount: null }), />Theo mặc định</)
  assert.match(cell(income, { incomeAccount: '5113 · Doanh thu' }), />5113 · Doanh thu</)
  assert.match(cell(tax, { tax: null, taxExempt: true }), />Không tính thuế</)
  assert.match(cell(tax, { tax: null, taxExempt: false }), />Chưa xác nhận</)
  assert.match(cell(tax, { tax: 'GTGT 8%', taxExempt: false }), />GTGT 8%</)
  assert.match(cell({ key: 'other', field: 'other', label: 'Other' }, {}), />—</)
  const service = { key: 'name', field: 'name', secondaryField: 'guest', label: 'Service' }
  const grouped = cell(service, { name: 'Laundry', guest: '<Synthetic guest>' })
  assert.match(grouped, /Laundry/)
  assert.match(grouped, /&lt;Synthetic guest&gt;/)
  assert.doesNotMatch(cell(service, { name: 'Laundry', guest: '' }), /data-ui="stack"/)
  const state = {
    key: 'state',
    field: 'state',
    label: 'State',
    kind: 'state' as const,
    tones: { incomplete: 'warning' as const, ready: 'positive' as const },
  }
  assert.match(cell(state, { state: 'incomplete' }), /data-tone="warning"[^>]*>[\s\S]*Cần thiết lập/)
  assert.doesNotMatch(cell({ ...state, tones: undefined }, { state: 'incomplete' }), /data-tone="warning"/)
})

test('Hospitality collection pager appears only when there is another page to reach', () => {
  const store = (pages: number, phase = 'ready') => ({
    value: () => ({ query, total: pages * 25, page: 1, pages, rows: [], counts: {}, isEmpty: false }),
    phase: () => phase,
    query: () => query,
  })
  assert.equal(collectionPager(rulesProps, store(1) as never), undefined)
  assert.ok(collectionPager(rulesProps, store(2) as never)?.nextHref)
  assert.equal(collectionPager(rulesProps, store(2, 'failed') as never), undefined)
})

test('Hospitality row actions retain owner scope and return row, and refuse external destinations', () => {
  const props = {
    path: '/admin/hospitality/billing?company=hotel&branches=north&branches=south&lang=vi',
    lang: 'en',
    defaultSort: 'openedAt',
    columns: [],
  } as unknown as HospitalityCollectionProps
  const filtered = { ...query, q: 'An', page: 3, sort: 'openedAt' }
  const result = collectionCellHref(
    props,
    filtered,
    {
      id: 'folio-1',
      nextHref: '/admin/hospitality/folios/folio-1?dialog=payment&company=foreign&branch=foreign&lang=vi',
    },
    'nextHref',
  )
  const url = new URL(result!, 'http://collection.local')
  assert.equal(url.searchParams.get('dialog'), 'payment')
  assert.equal(url.searchParams.get('company'), 'hotel')
  assert.equal(url.searchParams.get('branch'), null)
  assert.deepEqual(url.searchParams.getAll('branches'), ['north', 'south'])
  assert.equal(url.searchParams.get('lang'), 'en')
  const back = new URL(url.searchParams.get('returnTo')!, 'http://collection.local')
  assert.equal(back.searchParams.get('q'), 'An')
  assert.equal(back.searchParams.get('page'), '3')
  assert.match(back.hash, /folio-1/)
  const returned = new URL(
    hospitalityRecordBack(result!, '/admin/hospitality/folios'),
    'http://collection.local',
  )
  assert.equal(returned.pathname, '/admin/hospitality/billing')
  assert.equal(returned.searchParams.get('page'), '3')
  assert.equal(returned.searchParams.get('lang'), 'en')
  assert.equal(returned.hash, back.hash)
  const rule = new URL(
    collectionCellHref(
      props,
      filtered,
      { id: 'folio-1', nextHref: '/admin/hospitality/billing?record=hospitality.billingRule%3Aroom' },
      'nextHref',
    )!,
    'http://collection.local',
  )
  assert.equal(rule.pathname, '/admin/hospitality/billing')
  assert.equal(rule.searchParams.get('record'), 'hospitality.billingRule:room')
  assert.equal(rule.searchParams.get('page'), '3')
  assert.equal(rule.searchParams.get('q'), 'An')
  for (const nextHref of [
    'https://example.invalid/',
    '//example.invalid/',
    'javascript:alert(1)',
    '/admin/hospitality/../../website',
    '/admin/hospitality/\\example.invalid',
  ])
    assert.equal(collectionCellHref(props, filtered, { id: 'x', nextHref }, 'nextHref'), null)
})

test('Hospitality custom record links escape collection interception while sort/filter links stay in the paged store', () => {
  const current = new URL('https://hotel.test/admin/hospitality/product-fulfillments?company=hotel&lang=en')
  for (const recordParam of ['request', 'booking', 'delivery', 'connection']) {
    const record = new URL(current)
    record.searchParams.set(recordParam, 'record-1')
    assert.equal(isHospitalityCollectionNavigation({ recordParam }, record, current), false)
    for (const key of ['record', 'create', 'dialog']) {
      const next = new URL(current)
      next.searchParams.set(key, '1')
      assert.equal(isHospitalityCollectionNavigation({ recordParam }, next, current), false)
    }
    const filtered = new URL(current)
    filtered.searchParams.set('state', 'waiting')
    filtered.searchParams.set('sort', 'description')
    assert.equal(isHospitalityCollectionNavigation({ recordParam }, filtered, current), true)
    filtered.searchParams.set('company', 'another')
    assert.equal(isHospitalityCollectionNavigation({ recordParam }, filtered, current), false)
  }
})

test('Stock record back links keep the selected queue and row while overriding forged tenant scope', () => {
  const back =
    '/admin/hospitality/product-fulfillments?state=waiting&q=water&page=2&company=other#row=request-1'
  const current = `/admin/hospitality/product-fulfillments?company=hotel&lang=en&request=request-1&returnTo=${encodeURIComponent(back)}`
  const result = new URL(
    hospitalityRecordBack(current, '/admin/hospitality/product-fulfillments'),
    'http://hospitality.local',
  )
  assert.equal(result.searchParams.get('company'), 'hotel')
  assert.equal(result.searchParams.get('lang'), 'en')
  assert.equal(result.searchParams.get('state'), 'waiting')
  assert.equal(result.searchParams.get('page'), '2')
  assert.equal(result.hash, '#row=request-1')
  const unsafe = new URL(current, 'http://hospitality.local')
  unsafe.searchParams.set('returnTo', 'https://outside.invalid/steal')
  assert.equal(
    new URL(hospitalityRecordBack(unsafe.href, '/admin/hospitality/product-fulfillments'), unsafe).origin,
    unsafe.origin,
  )
})

test('Service-to-stock Back retains the service view and row without accepting a forged scope', () => {
  const target =
    '/admin/hospitality/services?state=charged&q=203&company=foreign&branches=outside#row=source-1'
  const current = `/admin/hospitality/product-fulfillments?company=hotel&branches=north&lang=en&request=request-1&returnTo=${encodeURIComponent(target)}`
  const back = new URL(
    hospitalityRecordBack(current, '/admin/hospitality/product-fulfillments'),
    'http://hospitality.local',
  )
  assert.equal(back.pathname, '/admin/hospitality/services')
  assert.equal(back.searchParams.get('state'), 'charged')
  assert.equal(back.searchParams.get('q'), '203')
  assert.equal(back.hash, '#row=source-1')
  assert.equal(back.searchParams.get('company'), 'hotel')
  assert.deepEqual(back.searchParams.getAll('branches'), ['north'])
  assert.equal(back.searchParams.get('lang'), 'en')
})

test('Catalogue Back retains filters and row with the current company and branch only', () => {
  for (const collection of ['properties', 'rooms', 'room-types', 'rate-plans', 'amenities', 'policies']) {
    const target = `/admin/hospitality/${collection}?q=deluxe&page=2&company=foreign&branch=outside#row=item-2`
    const current = `/admin/hospitality/${collection}/item-2?company=hotel&branch=north&lang=en&returnTo=${encodeURIComponent(target)}`
    const result = new URL(
      hospitalityRecordBack(current, `/admin/hospitality/${collection}`),
      'http://hospitality.local',
    )
    assert.equal(result.pathname, `/admin/hospitality/${collection}`)
    assert.equal(result.searchParams.get('q'), 'deluxe')
    assert.equal(result.searchParams.get('page'), '2')
    assert.equal(result.hash, '#row=item-2')
    assert.equal(result.searchParams.get('company'), 'hotel')
    assert.equal(result.searchParams.get('branch'), 'north')
    assert.equal(result.searchParams.get('lang'), 'en')
    const unsafe = new URL(current, result)
    unsafe.searchParams.set('returnTo', '/admin/hospitality/rooms/other/archive')
    assert.equal(
      new URL(hospitalityRecordBack(unsafe.href, '/admin/hospitality/rooms'), result).pathname,
      '/admin/hospitality/rooms',
    )
  }
})

test('A canonical collection answer keeps the returning row until the destination can restore focus', () => {
  const current =
    'http://hospitality.local/admin/hospitality/product-fulfillments?company=hotel&view=sources&q=203#row=source-1&top=280'
  const corrected = '/admin/hospitality/product-fulfillments?view=sources&q=203&company=hotel'
  assert.equal(collectionReplacementHref(current, corrected), corrected + '#row=source-1&top=280')
  assert.equal(
    collectionReplacementHref(current, '/admin/hospitality/services'),
    '/admin/hospitality/services',
  )
  assert.equal(
    collectionReplacementHref(current, 'https://outside.invalid/steal'),
    'https://outside.invalid/steal',
  )
  assert.equal(
    collectionReplacementHref(current.replace('#row=source-1&top=280', '#help'), corrected),
    corrected,
  )
})
