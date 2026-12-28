import type { ServeContext } from '@faifoapp/ketjs'
import type { FaifoTableGroup } from 'faifo-design'
import {
  customerInvoiceListSearch,
  paymentListSearch,
  vendorBillListSearch,
} from '../../packages/faifosuite/src/modules/account_backend/search.ts'
import type { AnyRow, RowListSpec } from '../../packages/faifosuite/src/modules/backend/row-list.ts'
import { rowListAnswer } from '../../packages/faifosuite/src/modules/backend/row-list-read.ts'
import type { RowListAnswer } from '../../packages/faifosuite/src/modules/backend/row-list-read.ts'
import {
  purchaseOrderListSearch,
  rfqListSearch,
} from '../../packages/faifosuite/src/modules/purchase_backend/search.ts'

type Client = {
  post: (path: string, body: string, options: { headers: Record<string, string> }) => Promise<Response>
}

/** What a list's table reads for `href`, the list's own URL, as its island asks for it. */
export const readList = async (client: Client, href: string): Promise<RowListAnswer> => {
  const url = new URL(href, 'http://ket.local')
  const lang = url.searchParams.get('lang') ?? 'vi'
  const response = await client.post(`${url.pathname}/read?lang=${lang}`, JSON.stringify({ href }), {
    headers: { 'content-type': 'application/json' },
  })
  const answer = (await response.json()) as { ok: boolean; value: RowListAnswer }
  if (!answer.ok) throw new Error(`${href} answered ${response.status}`)
  return answer.value
}

export const LISTS: Record<string, { path: string; spec: RowListSpec; read: string; args: AnyRow }> = {
  rfqs: {
    path: '/admin/purchase/rfqs',
    spec: rfqListSearch,
    read: 'purchase.listOrders',
    args: { states: ['draft', 'sent', 'to approve'], limit: 2_000 },
  },
  orders: {
    path: '/admin/purchase/orders',
    spec: purchaseOrderListSearch,
    read: 'purchase.listOrders',
    args: { states: ['purchase'], limit: 2_000 },
  },
  invoices: {
    path: '/admin/accounting/customer-invoices',
    spec: customerInvoiceListSearch,
    read: 'account.listMoves',
    args: { moveTypes: ['out_invoice', 'out_refund', 'out_receipt'] },
  },
  bills: {
    path: '/admin/accounting/vendor-bills',
    spec: vendorBillListSearch,
    read: 'account.listMoves',
    args: { moveTypes: ['in_invoice', 'in_refund', 'in_receipt'] },
  },
  payments: {
    path: '/admin/accounting/payments',
    spec: paymentListSearch,
    read: 'account.listPayments',
    args: {},
  },
}

export const token = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
export const rule = (field: string, operator: string, value?: unknown) => ({
  kind: 'rule',
  field,
  operator,
  ...(value === undefined ? {} : { value }),
})
export const filter = (field: string, operator: string, value?: unknown) =>
  `filter=${token(rule(field, operator, value))}`
export const q = (text: string) => `q=${encodeURIComponent(text)}`

/** What the reader sees of an answer: which rows, in which order, under which groups. */
export const seen = (answer: RowListAnswer) => {
  const groups = (nodes: readonly FaifoTableGroup[]): unknown[] =>
    nodes.map((node) => ({
      id: node.id,
      count: node.count,
      open: node.open ?? false,
      rows: node.rows?.map((row) => row.id),
      pager: node.pager?.label,
      children: node.children ? groups(node.children) : undefined,
    }))
  return {
    total: answer.total,
    page: answer.page,
    pages: answer.pages,
    isEmpty: answer.isEmpty,
    rows: answer.rows.map((row) => row.id),
    groups: answer.groups ? groups(answer.groups) : null,
    sorted: answer.sorted,
    previous: answer.previous,
    next: answer.next,
  }
}

/** The whole collection narrowed in memory, which is how these lists read before. */
export const inMemory = (rows: readonly AnyRow[], spec: RowListSpec, href: string) => {
  const target = new URL(href, 'http://ket.local')
  const translate = Object.assign((key: string) => key, { resolves: () => false })
  const ctx = { translate: () => translate, localeOf: () => 'vi' } as unknown as ServeContext
  return rowListAnswer(ctx, target, {} as never, {
    spec,
    rows,
    target,
    view: (row) => ({ id: String(row.id) }),
  })
}
