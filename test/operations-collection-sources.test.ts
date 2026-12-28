import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { customerInvoiceList } from '../packages/faifosuite/src/modules/account_backend/screens/customer-invoices/list.ts'
import { readDocuments } from '../packages/faifosuite/src/modules/account_backend/screens/document-list/read.ts'
import type { DocumentList } from '../packages/faifosuite/src/modules/account_backend/screens/document-list/types.ts'
import { paymentList } from '../packages/faifosuite/src/modules/account_backend/screens/payments/list.ts'
import { vendorBillList } from '../packages/faifosuite/src/modules/account_backend/screens/vendor-bills/list.ts'
import accountBackend from '../packages/faifosuite/src/modules/account_backend/index.ts'
import { purchaseListAnswer } from '../packages/faifosuite/src/modules/purchase_backend/screens/orders/read.ts'

const stopAfterRead = new Error('Collection read observed')
const request = { method: 'GET', headers: {} } as Parameters<Route>[1]

test('/admin/accounting/entries requests the complete authorized source before local filtering and paging', async () => {
  const path = '/admin/accounting/entries'
  const url = new URL(`https://ket.test${path}?page=8&lang=vi`)
  let observed: Record<string, unknown> | undefined
  const ctx = {
    manifest: { assets: {} },
    call: async (
      name: string,
      args: Record<string, unknown>,
      calledUrl: URL,
      calledRequest: Parameters<Route>[1],
    ) => {
      if (name === 'account.listMoves') {
        observed = args
        assert.equal(calledUrl, url)
        assert.equal(calledRequest, request)
        throw stopAfterRead
      }
      return []
    },
    // Opening a screen sets up the books only for someone who may.
    allows: async () => true,
    localeOf: () => 'vi',
    translate: () => (key: string) => key,
    menu: async () => [],
    scopeOf: async () => ({}),
    requestIdentityOf: async () => null,
    joint: async () => ({}),
    live: async () => ({ fills: [] }),
  } as unknown as ServeContext
  const route = (accountBackend.routes![path] as (ctx: ServeContext) => Route)(ctx)
  await assert.rejects(
    async () => route(url, request, {}),
    (error: unknown) => error === stopAfterRead,
  )
  assert.deepEqual(observed, { moveType: 'entry' })
})

type Read = (ctx: ServeContext, url: URL) => Promise<unknown>
const documents =
  (list: DocumentList): Read =>
  (ctx, url) =>
    readDocuments(list)(ctx, url, request, `${url.pathname}${url.search}`)
const purchases =
  (list: 'rfqs' | 'orders'): Read =>
  (ctx, url) =>
    purchaseListAnswer(ctx, url, request, url, list)

for (const [path, source, collection, read] of [
  [
    '/admin/accounting/customer-invoices',
    'account.listMoves',
    { moveTypes: ['out_invoice', 'out_refund', 'out_receipt'] },
    documents(customerInvoiceList),
  ],
  [
    '/admin/accounting/vendor-bills',
    'account.listMoves',
    { moveTypes: ['in_invoice', 'in_refund', 'in_receipt'] },
    documents(vendorBillList),
  ],
  ['/admin/accounting/payments', 'account.listPayments', {}, documents(paymentList)],
  [
    '/admin/purchase/rfqs',
    'purchase.listOrders',
    { states: ['draft', 'sent', 'to approve'] },
    purchases('rfqs'),
  ],
  ['/admin/purchase/orders', 'purchase.listOrders', { states: ['purchase'] }, purchases('orders')],
] as const) {
  test(`${path} asks its function for the page the URL names, and leaves names to it`, async () => {
    for (const mayListPartners of [true, false]) {
      const url = new URL(`https://ket.test${path}?q=needle&page=8&lang=vi`)
      const calls: string[] = []
      let observed: Record<string, unknown> | undefined
      const ctx = {
        call: async (
          name: string,
          args: Record<string, unknown>,
          _url: URL,
          calledRequest: Parameters<Route>[1],
        ) => {
          calls.push(name)
          if (name !== source) return []
          observed = args
          assert.equal(calledRequest, request)
          throw stopAfterRead
        },
        allows: async (name: string) => name !== 'partner.listPartners' || mayListPartners,
        localeOf: () => 'vi',
        translate: () => Object.assign((key: string) => key, { resolves: () => false }),
        live: async () => ({ fills: [], functions: {} }),
        manifest: { functions: {} },
      } as unknown as ServeContext
      await assert.rejects(
        async () => read(ctx, url),
        (error: unknown) => error === stopAfterRead,
      )
      const { listState, listMode, timezone, ...rest } = observed!
      // Whether the reader may see partner names is the function's to check, not the caller's to say.
      assert.deepEqual(rest, collection)
      assert.equal(listMode, 'rows')
      assert.equal(timezone, 'UTC')
      assert.equal((listState as Record<string, unknown>).q, 'needle')
      assert.equal((listState as Record<string, unknown>).page, 8)
      // No list of partners is loaded to put names on the page.
      assert.equal(calls.includes('partner.listPartners'), false)
    }
  })
}
