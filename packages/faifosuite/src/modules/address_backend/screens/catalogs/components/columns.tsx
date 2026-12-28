import type { Translator } from '@faifoapp/ketjs'
import { badge, RecordActions, type Column } from '../../../../../ui/page-kit.ts'
import type { CatalogListRow } from '../../types.ts'

export const catalogColumns = (_: Translator): Array<Column<CatalogListRow>> => [
  {
    key: 'country',
    label: _('address_backend.field.country'),
    priority: 'primary',
    width: 'wide',
    cell: (row) => row.title,
  },
  { key: 'version', label: _('address_backend.field.version'), cell: (row) => row.version },
  {
    key: 'status',
    label: _('address_backend.field.status'),
    kind: 'status',
    cell: (row) =>
      badge(
        row.installed ? _('address_backend.state.installed') : _('address_backend.state.available'),
        row.installed ? 'positive' : 'neutral',
      ),
  },
  {
    key: 'records',
    label: _('address_backend.field.records'),
    cell: (row) => (row.recordCount == null ? '—' : String(row.recordCount)),
  },
  {
    key: 'actions',
    label: _('address_backend.field.actions'),
    align: 'end',
    cell: (row) =>
      row.installed ? (
        _('address_backend.action.open')
      ) : (
        <RecordActions
          action={row.installAction}
          actions={[{ value: row.version, label: _('address_backend.action.install'), variant: 'primary' }]}
        />
      ),
  },
]
