import type { Translator } from '@faifoapp/ketjs'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import { selectionLabel } from '../../../backend/screen-values.ts'
import { SESSIONS_PATH } from '../../navigation.ts'
import type { PosListView } from '../../shared/list-view.ts'
import { SESSION_TONES } from '../../shared/orders-table.tsx'

export const SESSION_STATES = [
  'opening_control',
  'opened',
  'closing_control',
  'pending_approval',
  'closed',
] as const

const columns = (_: Translator): RowListColumn[] => [
  {
    key: 'name',
    label: _('pos_backend.field.session'),
    priority: 'primary',
    format: { kind: 'text', field: 'name' },
    sortKey: 'name',
  },
  {
    key: 'config',
    label: _('pos_backend.field.config'),
    priority: 'secondary',
    format: { kind: 'text', field: 'config' },
  },
  {
    key: 'state',
    label: _('pos_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: Object.fromEntries(
        SESSION_STATES.map((state) => [
          state,
          {
            label: selectionLabel(_, 'pos_backend', 'sessionState', state),
            tone: SESSION_TONES[state] ?? 'neutral',
          },
        ]),
      ),
    },
  },
  {
    key: 'start',
    label: _('pos_backend.field.startAt'),
    kind: 'date',
    format: { kind: 'text', field: 'start' },
    sortKey: 'startAt',
  },
]

export const sessionListView: PosListView = {
  path: SESSIONS_PATH,
  words: 'sessions',
  guide: 'sessions',
  opens: true,
  columns,
}
