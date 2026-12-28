// The shared search bar of a client list: what submitted searches and pauses in typing do to history when
// the server is slower than the reader.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { countingHost, mount } from '@faifoapp/ketjs-view'
import type { HostNode } from '@faifoapp/ketjs-view'
import type { SearchFilterConfig } from 'faifo-design'
import { searchFilterDemoConfig } from '#faifo-design/interactions/search-filter/demo.js'
import { createListSearch } from '../packages/faifosuite/src/ui/client/list-search.ts'

class Field extends EventTarget {
  value = ''
  matches(selector: string) {
    return selector.includes('search-filter-input')
  }
}
class Key extends Event {
  readonly key: string
  constructor(key: string) {
    super('keydown', { cancelable: true })
    this.key = key
  }
}
const turn = () => new Promise((resolve) => setTimeout(resolve, 5))
const pause = () => new Promise((resolve) => setTimeout(resolve, 290))
const byUi = (node: HostNode, ui: string): HostNode[] => [
  ...(node.attrs?.['data-ui'] === ui ? [node] : []),
  ...(node.children ?? []).flatMap((child) => byUi(child, ui)),
]

const list = (t: TestContext) => {
  const entries = ['/list']
  const address = () => new URL(entries.at(-1)!, 'http://ket.local')
  const document = Object.assign(new EventTarget(), { getElementById: () => null })
  const globals: Record<string, unknown> = {
    document,
    window: new EventTarget(),
    Element: Field,
    HTMLInputElement: Field,
    KeyboardEvent: Key,
    location: {
      origin: 'http://ket.local',
      get href() {
        return address().href
      },
    },
  }
  const kept = Object.keys(globals).map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  )
  for (const [name, value] of Object.entries(globals))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  const lifetime = new AbortController()

  type Asked = { q: string; signal: AbortSignal; answer: () => void; fail: () => void }
  const asked: Asked[] = []
  const counted = { asking: 0 }
  const config: SearchFilterConfig = {
    ...searchFilterDemoConfig,
    facets: [],
    customFilters: [],
    query: '',
    applyOnInput: true,
  }
  const search = createListSearch<string>({
    id: 'list-search',
    config,
    target: ({ query }, signal) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        asked.push({
          q: query,
          signal,
          answer: () => resolve(`/list?q=${encodeURIComponent(query)}`),
          fail: () => reject(new Error('HTTP 500')),
        })
      }),
    go: (target, history) => {
      const added = history === 'push' && target !== entries.at(-1)
      if (added) entries.push(target)
      else entries[entries.length - 1] = target
      return added
    },
    stays: () => true,
    asking: (change) => (counted.asking += change),
  })
  const host = countingHost()
  const container = host.root()
  mount(host, container, () => search.view() as never)
  const field = new Field()
  /** The dialog a phone filters in; the bar closes it when it is told to cancel. */
  const sheet = Object.assign(new EventTarget(), { open: false })
  sheet.addEventListener('cancel', () => (sheet.open = false))
  const root = Object.assign(new EventTarget(), {
    querySelector: (selector: string) =>
      selector.includes('search-filter-sheet') && sheet.open ? sheet : null,
    querySelectorAll: () => [field],
  })
  search.mount({ root, lifetime: lifetime.signal } as never)
  t.after(() => {
    lifetime.abort()
    search.dispose()
    for (const [name, own] of kept)
      if (own) Object.defineProperty(globalThis, name, own)
      else Reflect.deleteProperty(globalThis, name)
  })
  /** The bar's root hears an event of the field before the field's own handler does. */
  const fire = (event: Event) => {
    Object.defineProperty(event, 'target', { value: field, configurable: true })
    Object.defineProperty(event, 'currentTarget', { value: field, configurable: true })
    root.dispatchEvent(event)
    const input = byUi(container, 'search-filter-input')[0]
    assert.ok(input, 'the bar has a field')
    host.fire(input, event.type, event)
  }
  return {
    asked,
    counted,
    document,
    window: globals.window as EventTarget,
    sheet,
    type: (value: string) => {
      field.value = value
      fire(new Event('input'))
    },
    enter: () => fire(new Key('Enter')),
    shown: () => entries.map((href) => new URL(href, 'http://ket.local').searchParams.get('q') ?? ''),
  }
}

test('a search submitted before the one before it is answered leaves both in history', async (t) => {
  const page = list(t)
  page.type('LX')
  page.enter()
  page.type('LX AO')
  page.enter()
  assert.deepEqual(
    page.asked.map(({ q, signal }) => [q, signal.aborted]),
    [
      ['LX', false],
      ['LX AO', false],
    ],
  )
  // The later answer comes first, and waits for the entry before it.
  page.asked[1]!.answer()
  await turn()
  assert.deepEqual(page.shown(), [''])
  page.asked[0]!.answer()
  await turn()
  assert.deepEqual(page.shown(), ['', 'LX', 'LX AO'])
  assert.equal(page.counted.asking, 0)
})

test('a submitted search that fails does not hold back the one after it', async (t) => {
  const page = list(t)
  page.type('LX')
  page.enter()
  page.type('LX AO')
  page.enter()
  page.asked[1]!.answer()
  page.asked[0]!.fail()
  await turn()
  assert.deepEqual(page.shown(), ['', 'LX AO'])
  assert.equal(page.counted.asking, 0)
})

test('a pause in typing gives way to the rest of the words, and a submitted search does not', async (t) => {
  const page = list(t)
  page.type('LX')
  page.enter()
  page.type('LX A')
  await pause()
  page.type('LX AO')
  page.enter()
  assert.deepEqual(
    page.asked.map(({ q, signal }) => [q, signal.aborted]),
    [
      ['LX', false],
      ['LX A', true],
      ['LX AO', false],
    ],
  )
  page.asked[0]!.answer()
  page.asked[2]!.answer()
  await turn()
  assert.deepEqual(page.shown(), ['', 'LX', 'LX AO'])
})

test('Back drops every search still pending, the submitted ones too', async (t) => {
  const page = list(t)
  page.type('LX')
  page.enter()
  page.type('LX AO')
  page.enter()
  page.document.dispatchEvent(new Event('ket:popstate'))
  assert.equal(page.counted.asking, 0)
  for (const { signal, answer } of page.asked) {
    assert.equal(signal.aborted, true)
    answer()
  }
  await turn()
  assert.deepEqual(page.shown(), [''])
})

test('the filter sheet stays open over an answer and closes when the reader goes elsewhere', async (t) => {
  const page = list(t)
  page.sheet.open = true
  page.type('LX')
  page.enter()
  page.asked[0]!.answer()
  await turn()
  assert.deepEqual(page.shown(), ['', 'LX'])
  assert.equal(page.sheet.open, true)
  for (const [target, kind] of [
    [page.document, 'ket:popstate'],
    [page.document, 'ket:navigation-start'],
    [page.window, 'popstate'],
  ] as const) {
    page.sheet.open = true
    target.dispatchEvent(new Event(kind))
    assert.equal(page.sheet.open, false, kind)
  }
})

test('a link followed from the filter sheet closes it once the click is over', async (t) => {
  const page = list(t)
  page.sheet.open = true
  const link = {
    href: 'http://ket.local/list?page=2',
    target: '',
    hasAttribute: () => false,
    closest: () => link,
  }
  const click = Object.assign(new Event('click', { cancelable: true }), { button: 0 })
  Object.defineProperty(click, 'target', { value: link, configurable: true })
  page.window.dispatchEvent(click)
  assert.equal(page.sheet.open, true)
  await turn()
  assert.equal(page.sheet.open, false)
})

test('Back drops the words still waiting for their pause, and the bar can be used again', async (t) => {
  const page = list(t)
  page.type('LX')
  page.document.dispatchEvent(new Event('ket:popstate'))
  await pause()
  assert.equal(page.asked.length, 0)
  page.type('AO')
  await pause()
  page.asked[0]!.answer()
  await turn()
  assert.deepEqual(page.shown(), ['', 'AO'])
})
