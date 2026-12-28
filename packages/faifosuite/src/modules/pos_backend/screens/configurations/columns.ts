import type { Translator } from '@faifoapp/ketjs'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import { CONFIGS_PATH } from '../../navigation.ts'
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
    key: 'warehouse',
    label: _('pos_backend.field.warehouse'),
    priority: 'secondary',
    format: { kind: 'text', field: 'warehouse' },
  },
  {
    key: 'difference',
    label: _('pos_backend.field.maximumDifference'),
    align: 'end',
    kind: 'currency',
    format: { kind: 'text', field: 'difference' },
    sortKey: 'maximumDifference',
  },
]

export const configurationListView: PosListView = {
  path: CONFIGS_PATH,
  words: 'configs',
  guide: 'configurations',
  opens: false,
  columns,
}
