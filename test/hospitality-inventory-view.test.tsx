import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import type {
  InventoryPage,
  InventoryWorkbench,
} from '../packages/faifosuite/src/modules/hospitality_core/screens/inventory/data.ts'
import {
  inventoryReconcileInput,
  inventoryRulesInput,
} from '../packages/faifosuite/src/modules/hospitality_core/screens/inventory/form.ts'
import { inventoryPageView } from '../packages/faifosuite/src/modules/hospitality_core/screens/inventory/page.tsx'
import { inventoryReturnHash } from '../packages/faifosuite/src/modules/hospitality_core/screens/inventory/paths.ts'

const t = ((key: string) => key) as Translator
const record: InventoryWorkbench = {
  property: { id: 'hotel', name: 'Hotel', active: true, version: 3 },
  today: '2026-10-30',
  from: '2026-10-30',
  to: '2026-11-05',
  days: ['2026-10-30'],
  total: 1,
  page: 2,
  pages: 3,
  roomTypes: [
    {
      id: 'type-one',
      name: 'Type',
      code: 'TYPE',
      physical: 28,
      nights: [
        {
          date: '2026-10-30',
          total: 28,
          sold: 2,
          blocked: 0,
          available: 26,
          totalManual: false,
          minLos: 1,
          maxLos: 30,
          stopSell: false,
          closedToArrival: false,
          closedToDeparture: false,
        },
      ],
    },
  ],
}
const address =
  '/admin/hospitality/inventory?company=one&branches=north&branches=south&lang=en&property=hotel&from=2026-10-30&page=2&dialog=rules&roomType=type-one&date=2026-10-30'
const url = new URL(address, 'https://hospitality.test')

const draw = (held: Partial<InventoryPage> = {}) => {
  const page: InventoryPage = {
    address,
    record,
    canChange: true,
    canReconcile: false,
    requestKeys: { change: 'change-key', reconcile: 'reconcile-key' },
    errors: [],
    reconciliationErrors: [],
    ...held,
  }
  // The client draws the page from what crossed the wire.
  return renderToString(inventoryPageView(t, { locale: 'en' }, JSON.parse(JSON.stringify(page))))
}

test('Inventory native rule save and cancel retain the matrix opener and scoped page', () => {
  const html = draw()
  assert.match(html, /id="inventory-cell-type-one-2026-10-30"/)
  assert.match(html, /id="inventory-change"/)
  const form = html.match(/<form[^>]*id="inventory-rules-form"[^>]*>/)?.[0]
  assert.ok(form)
  for (const value of [
    'company=one',
    'branches=north',
    'branches=south',
    'page=2',
    'roomType=type-one',
    'date=2026-10-30',
  ])
    assert.ok(form.includes(value), value)
  assert.doesNotMatch(form, /hidden/)
  assert.match(html, /name="requestKey" value="change-key"/)
  assert.match(html, /#inventory-cell-type-one-2026-10-30/)
  assert.doesNotMatch(html, /hospitality\.local/)
  assert.equal(inventoryReturnHash(url), '#inventory-cell-type-one-2026-10-30')
  assert.equal(
    inventoryReturnHash(new URL('https://hospitality.test/admin/hospitality/inventory')),
    '#inventory-change',
  )
})

test('Inventory readonly never offers the rule dialog or change links; a writable refusal keeps its draft', () => {
  assert.doesNotMatch(
    draw({ canChange: false }),
    /id="inventory-rules-form"|id="inventory-change"|id="inventory-cell-/,
  )
  const html = draw({
    draft: {
      roomTypeId: 'type-one',
      from: '2026-10-30',
      to: '2026-11-05',
      minLos: '3',
      maxLos: '1',
      weekday1: '1',
      requestKey: 'typed-key',
    },
    errors: [{ field: 'minLos', code: 'inventory_los' }],
  })
  assert.match(html, /id="inventory-minLos"[^>]*value="3"[^>]*aria-invalid="true"/)
  assert.match(html, /id="inventory-maxLos"[^>]*value="1"/)
  assert.match(html, /name="requestKey" value="typed-key"/)
  assert.match(html, /data-layout="inline"/)
})

test('Inventory offers the count check only to a reader who may run it, with the week on screen', () => {
  assert.doesNotMatch(draw(), /inventory-reconcile-form/)
  const html = draw({ canReconcile: true })
  const form = html.match(/<form[^>]*id="inventory-reconcile-form"[^>]*>/)?.[0]
  assert.match(form ?? '', /action=reconcile/)
  assert.match(html, /name="requestKey" value="reconcile-key"/)
})

test('A rule change sends only the rules that were filled in, and names each field it refuses', () => {
  const form = {
    operation: 'change-rules',
    propertyId: 'hotel',
    roomTypeId: 'type-one',
    requestKey: 'key',
    expectedVersion: '3',
    from: '2026-10-30',
    to: '2026-11-05',
    weekday1: '1',
    weekday7: '1',
    total: '',
    minLos: ' 2 ',
    maxLos: '',
    stopSell: '1',
    closedToArrival: '0',
    closedToDeparture: '',
  }
  assert.deepEqual(inventoryRulesInput(form), {
    errors: [],
    args: {
      propertyId: 'hotel',
      roomTypeId: 'type-one',
      requestKey: 'key',
      expectedVersion: 3,
      from: '2026-10-30',
      to: '2026-11-05',
      weekdays: [1, 7],
      minLos: 2,
      stopSell: true,
      closedToArrival: false,
    },
  })
  const refused = inventoryRulesInput({
    ...form,
    expectedVersion: '',
    from: '2026-02-30',
    total: '2.5',
    stopSell: 'maybe',
  })
  assert.deepEqual(Object.fromEntries(refused.errors.map(({ field, code }) => [field, code])), {
    expectedVersion: 'transition_conflict',
    from: 'date',
    total: 'inventory_integer',
    stopSell: 'inventory_choice',
  })
  assert.deepEqual(inventoryReconcileInput({ from: '2026-10-30', page: '0' }).errors, [{ code: 'date' }])
  assert.deepEqual(inventoryReconcileInput({ from: '2026-10-30', page: '2' }).errors, [])
})
