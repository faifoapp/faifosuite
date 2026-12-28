import type { RecordContextEnvelope } from '../../../../ui/client/record-runtime.tsx'
import {
  createRecordContextCache,
  type RecordContextCacheReader,
} from '../../../../ui/client/scoped-cache.ts'
import type { SaleOrderModalData } from './types.ts'
import { orderWords } from './words.ts'

type Envelope = RecordContextEnvelope<SaleOrderModalData>
export type SaleOrderCacheReader = RecordContextCacheReader<SaleOrderModalData>
type Preview = { id: string; name: string; state: string; locked: boolean }

const policy = {
  namespace: 'sale.orders',
  version: 2,
  ttlMs: 5 * 60_000,
  maxEntries: 24,
  maxBytes: 64 * 1024,
}

export function saleOrderPreview(record: SaleOrderModalData['record']): Preview | null {
  const { id, name, state, locked } = record
  if (typeof id !== 'string' || typeof name !== 'string' || typeof state !== 'string') return null
  return { id, name, state, locked: locked === true }
}

const previewFrom = (record: Preview, lang: 'en' | 'vi'): Envelope => ({
  messages: Object.fromEntries(
    Object.entries(orderWords[lang])
      .filter(([key]) => key.startsWith('state.') || key === 'order.locked')
      .map(([key, value]) => [`sale_backend.${key}`, value]),
  ),
  data: {
    lang,
    record: { ...record, lines: [], pickings: [], invoices: [] },
    permissions: {},
    choices: {},
    draftId: '',
  },
})

export function createSaleOrderCache(lifetime: AbortSignal, source: URL) {
  const lang = (source.searchParams.get('lang') ?? document.documentElement.lang) === 'en' ? 'en' : 'vi'
  return createRecordContextCache<SaleOrderModalData, Preview>({
    policy,
    lifetime,
    source,
    locale: lang,
    own: (kind) => kind === 'sale.order' || kind === 'sale.variantMatrix',
    project: ({ data }) => saleOrderPreview(data.record),
    preview: (kept) => previewFrom(kept, lang),
  })
}
