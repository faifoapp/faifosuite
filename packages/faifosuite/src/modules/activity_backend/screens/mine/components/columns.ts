import type { Row, Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../../ui/client/row-list-island.tsx'
import { day, excerpt, words } from '../../../../mail_backend/screens/shared/format.ts'
import type { RowWords } from '../../../../mail_backend/screens/shared/work-list-shape.ts'

export const ACTIVITY_TONES: Record<string, 'neutral' | 'info' | 'positive' | 'warning' | 'danger'> = {
  overdue: 'danger',
  today: 'warning',
  planned: 'info',
  done: 'positive',
  canceled: 'neutral',
}

export const activityColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'summary',
    label: _('activity_backend.field.summary'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'summary' },
  },
  {
    key: 'target',
    label: _('activity_backend.field.target'),
    priority: 'secondary',
    format: { kind: 'text', field: 'target' },
  },
  { key: 'type', label: _('activity_backend.field.type'), format: { kind: 'text', field: 'type' } },
  { key: 'note', label: _('activity_backend.field.note'), format: { kind: 'text', field: 'note' } },
  { key: 'due', label: _('activity_backend.field.due'), format: { kind: 'text', field: 'due' } },
  {
    key: 'state',
    label: _('activity_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: Object.fromEntries(
        Object.entries(ACTIVITY_TONES).map(([state, tone]) => [
          state,
          { label: _(`activity_backend.state.${state}`), tone },
        ]),
      ),
    },
  },
]

export const activityRow = (row: Row, own: RowWords): FaifoTableRow => ({
  id: words(row, 'id'),
  summary: words(row, 'summary'),
  target: words(row, 'targetName') || '—',
  type: words(row, 'typeName'),
  note: excerpt(row.note),
  due: day(own, row.dueDate),
  state: words(row, 'state'),
})
