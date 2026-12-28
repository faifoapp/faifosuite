import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../../ui/client/row-list-island.tsx'
import { formatDateTime } from '../../../../../ui/date-format.ts'
import type { LeaveRecord } from '../types.ts'

export const LEAVE_TONES: Record<string, 'warning' | 'positive' | 'danger' | 'neutral'> = {
  requested: 'warning',
  approved: 'positive',
  rejected: 'danger',
  cancelled: 'neutral',
}

/** A saved day, or the first and last day of a range. */
export const dayRange = (locale: string, from: string, to: string): string => {
  const day = (value: string) =>
    formatDateTime(locale, value, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
  return from === to ? day(from) : `${day(from)} – ${day(to)}`
}

export const leaveColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'employee',
    label: _('hr_backend.field.employee'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'employee' },
    sortKey: 'employee',
  },
  {
    key: 'range',
    label: _('hr_backend.field.leaveDates'),
    priority: 'secondary',
    format: { kind: 'text', field: 'range' },
    sortKey: 'dateFrom',
  },
  {
    key: 'days',
    label: _('hr_backend.field.days'),
    align: 'end',
    width: 'narrow',
    format: { kind: 'number', field: 'days' },
  },
  {
    key: 'leaveType',
    label: _('hr_backend.field.leaveType'),
    format: { kind: 'text', field: 'leaveType' },
  },
  { key: 'reason', label: _('hr_backend.field.reason'), format: { kind: 'text', field: 'reason' } },
  {
    key: 'state',
    label: _('hr_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: Object.fromEntries(
        Object.entries(LEAVE_TONES).map(([state, tone]) => [
          state,
          { label: _(`hr_backend.state.${state}`), tone },
        ]),
      ),
    },
  },
]

export const leaveRow =
  (locale: string) =>
  (row: LeaveRecord): FaifoTableRow => ({
    id: row.id,
    employee: row.employee,
    range: dayRange(locale, row.dateFrom, row.dateTo),
    days: Number(row.requestedDays),
    leaveType: row.leaveType,
    reason: row.reason || '—',
    state: row.state,
  })
