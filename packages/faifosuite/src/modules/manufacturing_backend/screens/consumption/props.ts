import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { CONSUMPTION_PATH, ORDERS_PATH } from '../paths.ts'
import { tones } from '../components/tones.ts'

export const consumptionListProps = (_: Translator, initial: RowListAnswer, scope: string): RowListProps => ({
  // A row is one component of one order, and opens that order.
  href: initial.href,
  initial,
  read: `${CONSUMPTION_PATH}/read${scope}`,
  marker: 'manufacturing-variance-list',
  lang: _.locale,
  columns: [
    {
      key: 'order',
      label: _('manufacturing_backend.variance.order'),
      priority: 'primary',
      sortKey: 'order',
      format: { kind: 'text', field: 'order' },
    },
    {
      key: 'component',
      label: _('manufacturing_backend.field.component'),
      width: 'wide',
      format: { kind: 'text', field: 'component' },
    },
    {
      key: 'expected',
      label: _('manufacturing_backend.variance.expected'),
      align: 'end',
      priority: 'tertiary',
      format: { kind: 'text', field: 'expectedLabel' },
    },
    {
      key: 'used',
      label: _('manufacturing_backend.variance.used'),
      align: 'end',
      priority: 'tertiary',
      format: { kind: 'text', field: 'usedLabel' },
    },
    {
      key: 'difference',
      label: _('manufacturing_backend.variance.difference'),
      align: 'end',
      priority: 'primary',
      sortKey: 'difference',
      format: { kind: 'text', field: 'differenceLabel' },
    },
    {
      key: 'standing',
      label: _('manufacturing_backend.variance.standing'),
      kind: 'status',
      priority: 'tertiary',
      format: {
        kind: 'status',
        field: 'standing',
        tones: tones(_, 'variance', { over: 'danger', within: 'positive', under: 'warning' }),
      },
    },
  ],
  labels: rowListLabels(_, {
    empty: _('manufacturing_backend.variance.empty'),
    emptyHint: _('manufacturing_backend.variance.emptyHint'),
    announce: _.locale === 'en' ? '{from}–{to} of {total} rows' : '{from}–{to} / {total} dòng',
    announceNone: _('manufacturing_backend.variance.empty'),
  }),
  controls: { kind: 'bar', config: initial.search! },
  open: { kind: 'page', path: `${ORDERS_PATH}/orders/{id}${scope}`, idField: 'productionId' },
  chooseColumns: true,
  pin: [...SCOPE_KEYS],
})
