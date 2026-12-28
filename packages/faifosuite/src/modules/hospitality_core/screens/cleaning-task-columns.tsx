// The columns of a cleaning task table. A page the browser draws uses them, so nothing here is server-only.
import type { Translator } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../ui/date-format.ts'
import { badge, code, type Column } from '../../../ui/page-kit.ts'
import type { CleaningTaskRow } from './shared/housekeeping.tsx'

export const cleaningTone = (state: string): 'positive' | 'warning' | 'danger' | 'info' | 'neutral' => {
  if (state === 'todo') return 'warning'
  if (state === 'in_progress') return 'info'
  if (state === 'done') return 'positive'
  return 'neutral'
}

const requestedAt = (value: string, locale: string, timezone: string) =>
  formatDateTime(locale, new Date(value), {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

export const cleaningTaskColumns = (
  _: Translator,
  locale: string,
  timezone: string,
): Array<Column<CleaningTaskRow>> => [
  { key: 'code', label: _('hospitality_core.col.code'), cell: (row) => code(row.code), kind: 'identifier' },
  {
    key: 'room',
    label: _('hospitality_core.col.room'),
    cell: (row) => row.room?.name ?? row.room?.code ?? '—',
    priority: 'primary',
  },
  {
    key: 'status',
    label: _('hospitality_core.col.status'),
    cell: (row) =>
      badge(_(`hospitality_core.cleaningState.${row.state}`), cleaningTone(row.state), row.state),
    kind: 'status',
    priority: 'primary',
  },
  {
    key: 'priority',
    label: _('hospitality_core.col.priority'),
    cell: (row) =>
      badge(
        _(`hospitality_core.cleaningPriority.${row.priority}`),
        row.priority === 'urgent' ? 'danger' : 'neutral',
      ),
    kind: 'status',
  },
  {
    key: 'type',
    label: _('hospitality_core.col.type'),
    cell: (row) => _(`hospitality_core.cleaningType.${row.taskType}`),
  },
  {
    key: 'assignee',
    label: _('hospitality_core.col.assignee'),
    cell: (row) => row.assigneeName ?? row.assigneeId ?? '—',
  },
  {
    key: 'requestedAt',
    label: _('hospitality_core.col.requestedAt'),
    cell: (row) => requestedAt(row.requestedAt, locale, timezone),
    kind: 'date',
  },
]
