// A record or list preview is kept for the company whose scope was proven. When another tab changes
// the company before the answer, the answer read again must not be kept for the company before.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { createProductCache } from '../packages/faifosuite/src/modules/product_backend/screens/cache.ts'
import {
  createPurchaseOrderCache,
  purchaseOrderKept,
} from '../packages/faifosuite/src/modules/purchase_backend/screens/order/cache.ts'
import { createSaleOrderCache } from '../packages/faifosuite/src/modules/sale_backend/screens/order/cache.ts'
import { noteRecordChange } from '../packages/faifosuite/src/ui/client/record-changes.ts'
import { changeCompany } from './helpers/change-company.ts'

const later = () => new Promise((resolve) => setTimeout(resolve, 20))

/** A page whose session always proves to be in company A. */
const pageInCompanyA = (t: TestContext) => {
  const globals: Record<string, unknown> = {
    document: Object.assign(new EventTarget(), { documentElement: { lang: 'vi' } }),
    location: new URL('http://ket.local/admin'),
    fetch: async () =>
      Response.json({ partition: 'reader', cacheKey: 'A'.repeat(43), company: 'A', branch: null }),
  }
  const kept = Object.keys(globals).map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  )
  for (const [name, value] of Object.entries(globals))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  const page = new AbortController()
  t.after(async () => {
    page.abort()
    await later()
    for (const [name, own] of kept)
      if (own) Object.defineProperty(globalThis, name, own)
      else Reflect.deleteProperty(globalThis, name)
  })
  return page.signal
}

test('the product cache keeps no answer that came after the company changed', async (t) => {
  const lifetime = pageInCompanyA(t)
  const cache = createProductCache(lifetime, new URL('http://ket.local/admin/product'), 'vi', () => {})
  const previews: string[] = []
  const read = () =>
    cache.read<string>({ source: 'products' }, { page: 1 }, lifetime, (value) => previews.push(value))

  const overtaken = read()
  await later()
  changeCompany()
  overtaken.finish('product of B')
  await later()
  const next = read()
  await later()
  assert.deepEqual(previews, [], 'company A is not offered the product of B')

  next.finish('product of A')
  await later()
  read()
  await later()
  assert.deepEqual(previews, ['product of A'], 'a read the company did not change under is kept')

  read()
  changeCompany()
  await later()
  assert.deepEqual(previews, ['product of A'], 'nothing kept is offered once the company has changed')
})

test('the sales order cache keeps no answer that came after the company changed', async (t) => {
  const lifetime = pageInCompanyA(t)
  const cache = createSaleOrderCache(lifetime, new URL('http://ket.local/admin/sales/orders/one'))
  const previews: unknown[] = []
  const read = async (name: string, meanwhile = () => {}) => {
    await cache.read(
      async () => {
        await later()
        meanwhile()
        return {
          ok: true,
          value: { data: { record: { id: 'one', name, state: 'draft', locked: false } } },
        } as never
      },
      '/admin/sales/orders/one/context',
      lifetime,
      [],
      (preview) => previews.push(preview.data.record.name),
    )
    await later()
  }
  await read('order of B', changeCompany)
  await read('order of A')
  assert.deepEqual(previews, [], 'company A is not offered the order of B')
  await read('order of A')
  assert.deepEqual(previews, ['order of A'])
})

/** A purchase order page of company A, read through the cache every record page shares. */
const purchasePage = (lifetime: AbortSignal) => {
  const cache = createPurchaseOrderCache(lifetime, new URL('http://ket.local/admin/purchase/orders/one'))
  const previews: string[] = []
  const read = async (name: string, meanwhile = () => {}) => {
    await cache.read(
      async () => {
        await later()
        meanwhile()
        const record = { id: 'one', name, state: 'draft', lines: [], pickings: [], bills: [] }
        return { ok: true, value: { data: { record } } } as never
      },
      '/admin/purchase/orders/one/context',
      lifetime,
      [],
      (preview) => previews.push(String(preview.data.record.name)),
    )
    await later()
  }
  return { read, previews }
}

test('the purchase order cache keeps no answer that came after the company changed', async (t) => {
  const { read, previews } = purchasePage(pageInCompanyA(t))
  await read('order of B', changeCompany)
  await read('order of A')
  assert.deepEqual(previews, [], 'company A is not offered the order of B')
  await read('order of A')
  assert.deepEqual(previews, ['order of A'])
})

test('a purchase order is no longer kept once its receipt, bill or product changes', async (t) => {
  const { read, previews } = purchasePage(pageInCompanyA(t))
  for (const kind of ['stock.transfer', 'account.document', 'purchase_invoice.bill', 'product.variant']) {
    await read(kind)
    previews.length = 0
    await read(kind)
    assert.deepEqual(previews, [kind], 'the order is offered until something it names changes')
    document.dispatchEvent(new CustomEvent('faifo:records-changed', { detail: { kind } }))
    previews.length = 0
    await read(kind)
    assert.deepEqual(previews, [], `${kind} drops the kept order`)
  }
  previews.length = 0
  document.dispatchEvent(new CustomEvent('faifo:records-changed', { detail: { kind: 'crm.case' } }))
  await read('unrelated')
  assert.equal(previews.length, 1, 'a record the order does not name leaves it kept')
})

test('a change noted by another tab drops the kept purchase order', async (t) => {
  const lifetime = pageInCompanyA(t)
  const entries = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
    },
  })
  const heard = new EventTarget()
  const { addEventListener } = globalThis
  globalThis.addEventListener = heard.addEventListener.bind(heard) as typeof addEventListener
  t.after(() => {
    globalThis.addEventListener = addEventListener
    Reflect.deleteProperty(globalThis, 'localStorage')
  })
  const { read, previews } = purchasePage(lifetime)
  await read('order')
  noteRecordChange('stock.transfer')
  heard.dispatchEvent(Object.assign(new Event('storage'), { key: 'faifosuite:record-changes' }))
  await read('order')
  assert.deepEqual(previews, [], 'the receipt saved in the other tab ends the kept order')
  await read('order')
  assert.deepEqual(previews, ['order'])
})

test('a kept purchase order holds its name and state, and no line, price or partner', () => {
  const kept = purchaseOrderKept({
    messages: { 'purchase_backend.state.purchase': 'Đã đặt' },
    data: {
      record: {
        id: 'one',
        name: 'PO1',
        state: 'purchase',
        partnerName: 'Vendor',
        lines: [{ id: 'l1', name: 'Item', priceUnitLabel: '100' }],
        pickings: [],
        bills: [],
      },
    },
  } as never)
  assert.deepEqual(kept, { id: 'one', name: 'PO1', state: 'purchase', stateLabel: 'Đã đặt' })
})
