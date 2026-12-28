import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../../ui/client/row-list-island.tsx'

export type EmployeeListRow = {
  id: string
  code: string
  name: string
  branch: string
  timezone: string
  active: boolean
}

export const employeeColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'name',
    label: _('hr_backend.field.name'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'name' },
    sortKey: 'name',
  },
  {
    key: 'code',
    label: _('hr_backend.field.code'),
    priority: 'secondary',
    format: { kind: 'text', field: 'code' },
    sortKey: 'code',
  },
  {
    key: 'branch',
    label: _('hr_backend.field.branchId'),
    format: { kind: 'text', field: 'branch' },
    sortKey: 'branch',
  },
  {
    key: 'timezone',
    label: _('hr_backend.field.timezone'),
    format: { kind: 'text', field: 'timezone' },
  },
  {
    key: 'state',
    label: _('hr_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: {
        active: { label: _('hr_backend.state.active'), tone: 'positive' },
        archived: { label: _('hr_backend.state.archived'), tone: 'neutral' },
      },
    },
  },
]

export const employeeRow = (row: EmployeeListRow): FaifoTableRow => ({
  id: row.id,
  name: row.name,
  code: row.code,
  branch: row.branch,
  timezone: row.timezone,
  state: row.active ? 'active' : 'archived',
})
