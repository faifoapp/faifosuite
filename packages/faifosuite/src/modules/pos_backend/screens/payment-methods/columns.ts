import type { Translator } from '@faifoapp/ketjs'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import { METHODS_PATH } from '../../navigation.ts'
import type { PosListView } from '../../shared/list-view.ts'

const columns = (_: Translator): RowListColumn[] => [
  {
    key: 'name',
    label: _('pos_backend.field.name'),
    priority: 'primary',
    format: { kind: 'text', field: 'name' },
    sortKey: 'name',
  },
  {
    key: 'journal',
    label: _('pos_backend.field.journal'),
    priority: 'secondary',
    format: { kind: 'text', field: 'journal' },
  },
  { key: 'cash', label: _('pos_backend.field.isCash'), format: { kind: 'text', field: 'cash' } },
]

export const methodListView: PosListView = {
  path: METHODS_PATH,
  words: 'methods',
  guide: 'methods',
  opens: false,
  columns,
}
