import {
  loadSaleOrderCollection,
  loadSalePartnerNames,
} from '../packages/faifosuite/src/modules/sale_backend/screens/orders/collection.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { collectionSearchFrame } from '../packages/faifosuite/src/modules/backend/collection-search.ts'
import { transfersListScreen } from '../packages/faifosuite/src/modules/stock_backend/screens/transfers/page.tsx'
import { quotationSummary } from '../packages/faifosuite/src/modules/sale_backend/screens/quotations/summary.ts'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = translate.has

const urlFor = (path: string) =>
  new URL(`https://ket.test${path}?q=record&state=draft&sort=name&lang=vi&page=2`)
const frameFor = (url: URL) => collectionSearchFrame(url, {}, 'Search records')
const entries = Array.from({ length: 35 }, (_, index) => ({
  id: `record-${index + 1}`,
  name: `record ${String(index + 1).padStart(2, '0')}`,
}))
const links = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map(
    (match) => new URL(match[1].replaceAll('&amp;', '&'), 'https://ket.test'),
  )

const assertPage = (html: string) => {
  assert.match(html, /data-layout="command"/)
  assert.match(html, /31-35 \/ 35/)
  assert.doesNotMatch(html, />record 01</)
  assert.match(html, />record 31</)
  assert.match(html, />record 35</)
  assert.doesNotMatch(html, /data-view="kanban"|data-ui="col-config"/)
  const previous = links(html).find((url) => url.searchParams.get('page') === '1')
  assert.ok(previous)
  for (const [key, value] of Object.entries({ q: 'record', state: 'draft', sort: 'name', lang: 'vi' })) {
    assert.equal(previous.searchParams.get(key), value)
  }
  assert.ok(links(html).some((url) => url.searchParams.has('columns')))
  assert.ok(html.indexOf('data-ui="chrome-search"') < html.indexOf('data-ui="pager"'))
  assert.ok(html.indexOf('data-ui="pager"') < html.indexOf('data-ui="faifo-table"'))
}

test('stock transfers page complete rows and retain bulk selection and native record links', () => {
  const url = urlFor('/admin/stock/transfers')
  const selection = {
    formId: 'transfers-bulk',
    action: '/admin/stock/transfers/bulk?lang=vi',
    actions: [{ id: 'cancel', label: 'Cancel selected' }],
  }
  const html = renderToString(
    transfersListScreen(
      translate,
      {
        rows: entries.map((row) => ({
          ...row,
          operationType: 'Internal',
          source: 'Source',
          destination: 'Destination',
          scheduledDate: '2026-09-19',
          state: 'draft',
          href: `/admin/stock/transfers/${row.id}?lang=vi`,
        })),
        createHref: '/admin/stock/transfers/new?lang=vi',
        table: { selection },
      },
      frameFor(url),
    ),
  )
  assertPage(html)
  assert.equal(html.match(/data-ui="ft-row-select"/g)?.length, 5)
  assert.match(html, /form="transfers-bulk"/)
  const headerStart = html.indexOf('data-ui="list-page-header"')
  const header = html.slice(headerStart, html.indexOf('</header>', headerStart))
  assert.match(header, /href="\/admin\/stock\/transfers\/new\?lang=vi"/)
  assert.match(header, /data-ui="list-page-tools"[\s\S]*?id="transfers-bulk"/)
  assert.ok(html.indexOf('id="transfers-bulk"') < html.indexOf('data-ui="chrome-search"'))
  assert.match(html, /href="\/admin\/stock\/transfers\/record-31\?lang=vi"/)
})

test('sale quotation summary counts the full collection, not the page', () => {
  const rows = entries.map((row) => ({ ...row, state: 'draft' }))
  assert.match(quotationSummary(translate, rows), /sale_backend.quotation.summary.draft: 35/)
})

test('sales collection reads beyond 500 orders before visible-field search and pagination', async () => {
  const history = Array.from({ length: 1035 }, (_, index) => ({
    id: `sale-${index + 1}`,
    name: `Order ${index + 1}`,
    partnerName: index >= 1000 ? 'Late customer' : 'Earlier customer',
    dateOrder: '2026-09-19',
    state: 'draft',
    amountTotal: '1.25',
    currency: 'USD',
  }))
  const calls: Array<{ limit: number; offset: number }> = []
  const all = await loadSaleOrderCollection(async (page) => {
    calls.push(page)
    return history.slice(page.offset, page.offset + page.limit)
  })
  assert.deepEqual(calls, [
    { limit: 500, offset: 0 },
    { limit: 500, offset: 500 },
    { limit: 500, offset: 1000 },
  ])
  assert.equal(all.length, 1035)
  const matching = all.filter((row) => row.partnerName.toLocaleLowerCase().includes('late customer'))
  assert.equal(matching.length, 35)
  assert.equal(matching[0]?.name, 'Order 1001')
  assert.equal(matching.at(-1)?.name, 'Order 1035')
})

test('sales collection verifies the end after a full batch and propagates retrieval failures', async () => {
  const offsets: number[] = []
  const all = await loadSaleOrderCollection(async ({ offset }) => {
    offsets.push(offset)
    return offset === 0 ? Array.from({ length: 500 }, (_, id) => ({ id })) : []
  })
  assert.equal(all.length, 500)
  assert.deepEqual(offsets, [0, 500])
  await assert.rejects(
    loadSaleOrderCollection(async ({ offset }) => {
      if (offset) throw new Error('Order retrieval refused')
      return Array.from({ length: 500 }, (_, id) => ({ id }))
    }),
    /Order retrieval refused/,
  )
})

test('sales partner names remain complete beyond the explicit-ID lookup limit', async () => {
  const ids = Array.from({ length: 2035 }, (_, index) => `customer-${index + 1}`)
  const batches: string[][] = []
  const names = await loadSalePartnerNames(ids, async (batch) => {
    batches.push(batch)
    return batch.map((id) => ({ id, name: `Name of ${id}` }))
  })
  assert.deepEqual(
    batches.map((batch) => batch.length),
    [2000, 35],
  )
  assert.equal(names.size, 2035)
  assert.equal(names.get('customer-2035'), 'Name of customer-2035')
})
