import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { ORDERS_PATH } from '../paths.ts'
import { tones } from '../components/tones.ts'

export const orderListProps = (_: Translator, initial: RowListAnswer, scope: string): RowListProps => ({
  href: initial.href,
  initial,
  read: `${ORDERS_PATH}/read${scope}`,
  marker: 'manufacturing-order-list',
  lang: _.locale,
  columns: [
    {
      key: 'name',
      label: _('manufacturing_backend.field.name'),
      priority: 'primary',
      width: 'wide',
      sortKey: 'name',
      format: { kind: 'text', field: 'name' },
    },
    {
      key: 'product',
      label: _('manufacturing_backend.field.product'),
      priority: 'secondary',
      sortKey: 'product',
      format: { kind: 'text', field: 'product' },
    },
    {
      key: 'quantity',
      label: _('manufacturing_backend.field.quantity'),
      align: 'end',
      format: { kind: 'text', field: 'quantity' },
    },
    {
      key: 'deadline',
      label: _('manufacturing_backend.source.deadline'),
      sortKey: 'due',
      optional: true,
      format: { kind: 'text', field: 'deadline' },
    },
    {
      key: 'state',
      label: _('manufacturing_backend.field.state'),
      kind: 'status',
      format: {
        kind: 'status',
        field: 'state',
        tones: tones(_, 'state', {
          draft: 'neutral',
          confirmed: 'neutral',
          in_progress: 'warning',
          to_close: 'neutral',
          done: 'positive',
          cancelled: 'danger',
        }),
      },
    },
    {
      key: 'material',
      label: _('manufacturing_backend.field.material'),
      kind: 'status',
      format: {
        kind: 'status',
        field: 'material',
        tones: tones(_, 'material', { ready: 'positive', waiting: 'warning', short: 'danger' }),
      },
    },
  ],
  labels: rowListLabels(_, {
    empty: _('manufacturing_backend.empty.orders'),
    emptyHint: _('manufacturing_backend.empty.ordersHint'),
    announce: _.locale === 'en' ? '{from}–{to} of {total} orders' : '{from}–{to} / {total} lệnh sản xuất',
    announceNone: _('manufacturing_backend.empty.orders'),
  }),
  controls: { kind: 'bar', config: initial.search! },
  open: { kind: 'page', path: `${ORDERS_PATH}/orders/{id}${scope}` },
  chooseColumns: true,
  pin: [...SCOPE_KEYS, 'preset'],
})
