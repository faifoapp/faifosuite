import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ListState, Translator } from '@faifoapp/ketjs'
import { listSearchFilterConfig } from '../packages/faifosuite/src/modules/backend/search-filter.ts'
import { productSearchConfig } from '../packages/faifosuite/src/modules/product_backend/screens/list/search-bar.ts'

const words = (locale: string): Translator =>
  Object.assign((key: string) => key.replace('backend.search.operator.', ''), {
    locale,
    resolves: () => false,
  }) as unknown as Translator

const spec = {
  key: 'test.list',
  filterable: [
    { key: 'total', label: 'Total', type: 'number' as const },
    { key: 'stars', label: 'Stars', type: 'number' as const, choices: ['4', '5'] },
    { key: 'name', label: 'Name', type: 'text' as const },
  ],
}

const state = (...rules: Array<[string, string, unknown]>): ListState => ({
  presets: [],
  filters: rules.map(([field, operator, value]) => ({ kind: 'rule', field, operator, value }) as never),
  groupBy: [],
  sort: [],
  openGroups: [],
  groupPages: {},
  page: 1,
  includeArchived: false,
})

const rules = state(
  ['total', 'gte', 28600.5],
  ['total', 'between', [850000, 900000]],
  ['stars', 'equals', 4],
  ['name', 'equals', '850.5'],
)
const bar = (locale: string) =>
  listSearchFilterConfig(words(locale), { name: 'bar', bodyId: 'body', spec, state: rules, favorites: [] })

test("a list says a number rule in the reader's marks and keeps the plain decimal", () => {
  const vi = bar('vi')
  const en = bar('en')
  assert.equal(vi.numberLocale, 'vi')
  assert.match(vi.facets[0]!.label, /28\.600,5$/)
  assert.match(vi.facets[1]!.label, /850\.000.*900\.000$/)
  assert.match(en.facets[0]!.label, /28,600\.5$/)
  for (const config of [vi, en])
    assert.deepEqual(
      config.customFilters!.map(({ value }) => value),
      ['28600.5', '850000,900000', '4', '850.5'],
    )
})

test('only a number the reader types carries its language with the chip', () => {
  assert.deepEqual(
    bar('vi').facets.map(({ numberLocale }) => numberLocale),
    ['vi', 'vi', undefined, undefined],
  )
  assert.match(bar('vi').facets[3]!.label, /850\.5$/)
  // The pseudo-locale of the interface reads numbers as English does.
  assert.equal(bar('qps').numberLocale, 'en')
})

test('the product list words its rules the same way in the browser', () => {
  const base = { ...bar('vi'), facets: [], customFilters: [] }
  const config = productSearchConfig(base, rules, [], '/admin/products')
  assert.deepEqual(config.facets, bar('vi').facets)
  assert.deepEqual(config.customFilters, bar('vi').customFilters)
})
