import type { Translator } from '@faifoapp/ketjs'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import { selectionLabel } from '../../../backend/screen-values.ts'
import { ORDERS_PATH } from '../../navigation.ts'
import type { PosListView } from '../../shared/list-view.ts'
import { ORDER_TONES } from '../../shared/orders-table.tsx'

export const ORDER_STATES = ['draft', 'paid', 'done', 'cancel'] as const

export const orderColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'reference',
    label: _('pos_backend.field.receipt'),
    priority: 'primary',
    format: { kind: 'text', field: 'reference' },
    sortKey: 'posReference',
  },
  {
    key: 'customer',
    label: _('pos_backend.field.customer'),
    priority: 'secondary',
    format: { kind: 'text', field: 'customer' },
  },
  {
    key: 'state',
    label: _('pos_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: Object.fromEntries(
        ORDER_STATES.map((state) => [
          state,
          {
            label: selectionLabel(_, 'pos_backend', 'orderState', state),
            tone: ORDER_TONES[state] ?? 'neutral',
          },
        ]),
      ),
    },
  },
  {
    key: 'total',
    label: _('pos_backend.field.total'),
    align: 'end',
    kind: 'currency',
    format: { kind: 'text', field: 'total' },
    sortKey: 'amountTotal',
  },
]

export const orderListView: PosListView = {
  path: ORDERS_PATH,
  words: 'orders',
  guide: 'orders',
  opens: true,
  columns: orderColumns,
}
