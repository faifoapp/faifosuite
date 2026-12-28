import type { Translator } from '@faifoapp/ketjs'
import type { SearchFilterConfig } from 'faifo-design'
import type { RowListColumn, RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { formatDateTime, formatMoney } from '../../../../ui/format.ts'
import { rowListLabels } from '../../../backend/row-list-islands.ts'
import type { RowListSearchOptions } from '../../../backend/row-list-read.ts'
import type { PurchaseOrderList } from '../../order-navigation.ts'
import { labelOf } from '../shared.tsx'

export const orderSearchOptions = (_: Translator, list: PurchaseOrderList): RowListSearchOptions => {
  const marker = list === 'rfqs' ? 'purchase-rfq' : 'purchase-order'
  return {
    name: `${marker}-filter`,
    bodyId: `${marker}-list`,
    functions: {
      apply: 'purchase_backend.applySearchFilter',
      saveFavorite: 'purchase_backend.saveSearchFavorite',
      deleteFavorite: 'purchase_backend.deleteSearchFavorite',
      setDefaultFavorite: 'purchase_backend.setDefaultSearchFavorite',
    },
    labels: { searchPlaceholder: _(`purchase_backend.${list}.title`) },
  }
}

const stateTones = {
  draft: 'neutral',
  sent: 'info',
  'to approve': 'warning',
  purchase: 'positive',
  done: 'positive',
  cancel: 'danger',
} as const

const columns = (_: Translator): RowListColumn[] => [
  {
    key: 'name',
    label: _('purchase_backend.field.name'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'name' },
    sortKey: 'name',
  },
  { key: 'vendor', label: _('purchase_backend.field.vendor'), format: { kind: 'text', field: 'vendor' } },
  {
    key: 'date',
    label: _('purchase_backend.field.dateOrder'),
    kind: 'date',
    format: { kind: 'text', field: 'date' },
    sortKey: 'dateOrder',
  },
  {
    key: 'state',
    label: _('purchase_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: Object.fromEntries(
        Object.entries(stateTones).map(([state, tone]) => [
          state,
          { label: labelOf(_, 'state', state), tone },
        ]),
      ),
    },
  },
  {
    key: 'invoice',
    label: _('purchase_backend.field.invoiceStatus'),
    format: { kind: 'text', field: 'invoice' },
  },
  {
    key: 'total',
    label: _('purchase_backend.field.amountTotal'),
    align: 'end',
    kind: 'currency',
    format: { kind: 'text', field: 'total' },
    sortKey: 'amountTotal',
  },
]

export const orderListRow = (_: Translator, row: Record<string, unknown>) => ({
  id: String(row.id),
  name: String(row.name),
  vendor: String(row.partnerName ?? row.partnerId),
  date: row.dateOrder
    ? formatDateTime(_.locale, new Date(`${String(row.dateOrder).slice(0, 10)}T00:00:00Z`), {
        dateStyle: 'short',
        timeZone: 'UTC',
      })
    : '',
  state: String(row.state),
  invoice: labelOf(_, 'invoiceStatus', row.invoiceStatus),
  total: formatMoney(_, row.amountTotal, row.currency),
})

export const orderListProps = (
  _: Translator,
  list: PurchaseOrderList,
  options: {
    href: string
    read: string
    bar: SearchFilterConfig
    /** The record address with `{id}` for the row, in the list's scope. */
    page: string
    createHref?: string | null
  },
): RowListProps => ({
  href: options.href,
  read: options.read,
  marker: orderSearchOptions(_, list).bodyId,
  lang: _.locale,
  columns: columns(_),
  labels: rowListLabels(_, {
    empty: _(list === 'rfqs' ? 'purchase_backend.empty' : 'purchase_backend.orders.empty'),
    emptyHint: _(list === 'rfqs' ? 'purchase_backend.emptyHint' : 'purchase_backend.orders.emptyHint'),
    announce: _.locale === 'en' ? '{from}–{to} of {total} records' : '{from}–{to} / {total} chứng từ',
    announceNone: _('purchase_backend.empty'),
  }),
  controls: { kind: 'bar', config: options.bar },
  open: { kind: 'page', path: options.page },
  createHref: options.createHref,
  ...(options.createHref
    ? {
        headerLinks: [
          { label: _('purchase_backend.action.createRfq'), page: options.createHref, variant: 'primary' },
        ],
      }
    : {}),
})
