import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  stockRecordBack,
  stockRecordHref,
} from '../packages/faifosuite/src/modules/stock_backend/record-navigation.ts'
import {
  COUNTS_PATH,
  countHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/counts/shared.ts'
import {
  DELIVERY_PATHS,
  deliveryHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/delivery/shared.ts'
import {
  FORECAST_PATH,
  forecastHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/forecast/shared.ts'
import {
  LANDED_COSTS_PATH,
  landedCostHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/landed-costs/shared.ts'
import {
  REPLENISHMENT_PATH,
  replenishmentHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/replenishment/shared.ts'
import {
  STOCK_REPORTS,
  type StockReport,
  reportHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/reports/shared.ts'
import {
  SCRAPS_PATH,
  scrapHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/scraps/shared.ts'
import {
  SEARCH_PATH,
  searchHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/search/shared.ts'
import {
  VALUATION_PATH,
  valuationHref,
} from '../packages/faifosuite/src/modules/stock_backend/screens/valuation/shared.ts'

const scope = 'lang=en&company=one&companies=one&companies=two&branch=x&branches=x&branches=y'
type Patch = Record<string, string | null>

test('Every Stock list keeps each company and branch of its address when it filters or pages', () => {
  const lists: [string, (href: string, patch: Patch) => string][] = [
    [COUNTS_PATH, countHref],
    [SCRAPS_PATH, scrapHref],
    [REPLENISHMENT_PATH, replenishmentHref],
    [FORECAST_PATH, forecastHref],
    [LANDED_COSTS_PATH, landedCostHref],
    [VALUATION_PATH, valuationHref],
    [SEARCH_PATH, searchHref],
    ...(Object.keys(STOCK_REPORTS) as StockReport[]).map(
      (report): [string, (href: string, patch: Patch) => string] => [
        STOCK_REPORTS[report].path,
        (href, patch) => reportHref(report, href, patch),
      ],
    ),
    ...Object.values(DELIVERY_PATHS).map((path): [string, (href: string, patch: Patch) => string] => [
      path,
      (href, patch) => deliveryHref(path, href, patch),
    ]),
  ]
  for (const [path, patched] of lists)
    assert.equal(patched(`${path}?${scope}`, { q: 'x', page: '2' }), `${path}?${scope}&q=x&page=2`)
})

test('A Stock record keeps each company and branch on the way in and back', () => {
  const list = new URL(`http://ket.local/admin/stock/lots?${scope}&q=x`)
  const record = stockRecordHref(list, '/admin/stock/lots', 'A', true)
  assert.ok(record.startsWith(`/admin/stock/lots/A?${scope}&returnTo=`), record)
  assert.equal(stockRecordBack(new URL(record, list), '/admin/stock/lots'), `/admin/stock/lots?${scope}&q=x`)
  // A way back into another scope is not followed.
  const other = new URL(record.replace('companies=two', 'companies=three'), list)
  assert.equal(
    stockRecordBack(other, '/admin/stock/lots'),
    `/admin/stock/lots?${scope.replace('companies=two', 'companies=three')}`,
  )
})
