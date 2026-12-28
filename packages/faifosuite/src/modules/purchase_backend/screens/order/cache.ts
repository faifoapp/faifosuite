import type { RecordContextEnvelope } from '../../../../ui/client/record-runtime.tsx'
import {
  createRecordContextCache,
  type RecordContextCacheReader,
} from '../../../../ui/client/scoped-cache.ts'
import type { PurchaseOrderModalData } from './page.tsx'

type Envelope = RecordContextEnvelope<PurchaseOrderModalData>
type Row = Record<string, unknown>
export type PurchaseOrderCacheReader = RecordContextCacheReader<PurchaseOrderModalData>
/** What stays on the machine names the order and its state, never its lines, prices or partner. */
type Kept = { id: string; name: string; state: string; stateLabel: string }

const select = (row: Row, keys: readonly string[]): Row =>
  Object.fromEntries(keys.filter((key) => Object.hasOwn(row, key)).map((key) => [key, row[key]]))

/** The order as the server first draws its page; only `purchaseOrderKept` is stored. */
export function purchaseOrderPreview({ data, messages }: Envelope): Envelope {
  const { record } = data
  return {
    messages,
    data: {
      lang: data.lang,
      permissions: {},
      choices: {},
      draftId: '',
      record: {
        ...select(record, [
          'id',
          'name',
          'state',
          'partnerName',
          'dateOrder',
          'datePlanned',
          'display',
          'currency',
        ]),
        lines: record.lines.map((row) =>
          select(row, ['id', 'name', 'productQty', 'qtyReceived', 'qtyInvoiced', 'priceUnitLabel']),
        ),
        pickings: record.pickings.map((row) => select(row, ['id', 'name', 'state'])),
        bills: record.bills.map((row) => select(row, ['id', 'name', 'state'])),
      },
    },
  }
}

export function purchaseOrderKept({ data, messages }: Envelope): Kept | null {
  const { id, name, state } = data.record
  if (typeof id !== 'string' || typeof name !== 'string' || typeof state !== 'string') return null
  return { id, name, state, stateLabel: messages?.[`purchase_backend.state.${state}`] ?? state }
}

const policy = {
  namespace: 'purchase.orders',
  version: 2,
  ttlMs: 5 * 60_000,
  maxEntries: 24,
  maxBytes: 64 * 1024,
}

/** Saving a receipt, a bill or a product can move the order's state while the order is not open. */
export const purchaseOrderDependsOn = (kind: string): boolean =>
  kind === 'stock.transfer' ||
  ['account.', 'purchase_invoice.'].some((prefix) => kind.startsWith(prefix)) ||
  (kind.startsWith('product.') && kind !== 'product.catalogue-cache')

export function createPurchaseOrderCache(lifetime: AbortSignal, source: URL) {
  const lang = (source.searchParams.get('lang') ?? document.documentElement.lang) === 'en' ? 'en' : 'vi'
  return createRecordContextCache<PurchaseOrderModalData, Kept>({
    policy,
    lifetime,
    source,
    locale: lang,
    own: (kind) => kind?.startsWith('purchase.') === true,
    related: purchaseOrderDependsOn,
    project: purchaseOrderKept,
    preview: ({ id, name, state, stateLabel }) => ({
      messages: { [`purchase_backend.state.${state}`]: stateLabel },
      data: {
        lang,
        record: { id, name, state, lines: [], pickings: [], bills: [] },
        permissions: {},
        choices: {},
        draftId: '',
      },
    }),
  })
}
