import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { WORK_PATH } from '../paths.ts'
import { tones } from '../components/tones.ts'

export const workListProps = (_: Translator, initial: RowListAnswer, scope: string): RowListProps => ({
  href: initial.href,
  initial,
  read: `${WORK_PATH}/read${scope}`,
  marker: 'manufacturing-work-list',
  lang: _.locale,
  columns: [
    {
      key: 'order',
      label: _('manufacturing_backend.work.order'),
      priority: 'primary',
      sortKey: 'order',
      format: { kind: 'text', field: 'order' },
    },
    {
      key: 'name',
      label: _('manufacturing_backend.field.operation'),
      priority: 'secondary',
      width: 'wide',
      format: { kind: 'text', field: 'name' },
    },
    {
      key: 'workCenter',
      label: _('manufacturing_backend.work.center'),
      format: { kind: 'text', field: 'workCenter' },
    },
    {
      key: 'operator',
      label: _('manufacturing_backend.work.operator'),
      format: { kind: 'text', field: 'operatorLabel' },
    },
    {
      key: 'minutes',
      label: _('manufacturing_backend.work.minutes'),
      align: 'end',
      sortKey: 'minutes',
      format: { kind: 'text', field: 'minutes' },
    },
    {
      key: 'state',
      label: _('manufacturing_backend.field.state'),
      kind: 'status',
      format: {
        kind: 'status',
        field: 'state',
        tones: tones(_, 'workState', {
          pending: 'neutral',
          ready: 'info',
          in_progress: 'warning',
          paused: 'neutral',
          done: 'positive',
        }),
      },
    },
  ],
  labels: rowListLabels(_, {
    empty: _('manufacturing_backend.work.empty'),
    emptyHint: _('manufacturing_backend.work.emptyHint'),
    announce: _.locale === 'en' ? '{from}–{to} of {total} operations' : '{from}–{to} / {total} công đoạn',
    announceNone: _('manufacturing_backend.work.empty'),
  }),
  controls: { kind: 'bar', config: initial.search! },
  open: { kind: 'page', path: `${WORK_PATH}/{id}${scope}` },
  pin: [...SCOPE_KEYS, 'preset'],
})
