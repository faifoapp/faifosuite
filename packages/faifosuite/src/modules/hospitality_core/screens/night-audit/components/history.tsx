// The property's last audit runs.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { formatDateTime } from '../../../../../ui/date-format.ts'
import {
  badge,
  dataTable,
  emptyState,
  formatMoney,
  Section,
  type Column,
  type Tone,
} from '../../../../../ui/page-kit.ts'
import type { NightAuditRun } from '../data.ts'

const TONES: Record<string, Tone> = { completed: 'positive', failed: 'danger', running: 'warning' }

const columns = (_: Translator, locale: string): Array<Column<NightAuditRun>> => {
  const figure = (key: string) => _(`hospitality_core.nightAudit.metric.${key}`)
  return [
    {
      key: 'date',
      label: _('hospitality_core.nightAudit.col.date'),
      cell: (run) =>
        formatDateTime(locale, new Date(`${run.auditDate}T12:00:00Z`), {
          dateStyle: 'medium',
          timeZone: 'UTC',
        }),
      kind: 'date',
      priority: 'primary',
    },
    { key: 'heldCount', label: figure('heldArrivals'), cell: (run) => String(run.heldCount) },
    { key: 'roomNightCount', label: figure('roomNights'), cell: (run) => String(run.roomNightCount) },
    {
      key: 'status',
      label: _('hospitality_core.col.status'),
      cell: (run) => badge(_(`hospitality_core.nightAudit.state.${run.state}`), TONES[run.state] ?? 'info'),
      kind: 'status',
    },
    {
      key: 'inHouse',
      label: figure('inHouse'),
      cell: (run) => String(run.inHouseCount),
      align: 'end',
      kind: 'number',
    },
    {
      key: 'services',
      label: figure('services'),
      cell: (run) => String(run.servicePosted),
      align: 'end',
      kind: 'number',
    },
    {
      key: 'rent',
      label: figure('rent'),
      cell: (run) => String(run.rentPosted),
      align: 'end',
      kind: 'number',
    },
    {
      key: 'amount',
      label: _('hospitality_core.col.amount'),
      cell: (run) => formatMoney(_, run.totalAmount),
      align: 'end',
      kind: 'currency',
    },
    {
      key: 'attempt',
      label: _('hospitality_core.nightAudit.col.attempt'),
      cell: (run) => String(run.attempt),
      align: 'end',
      kind: 'number',
    },
  ]
}

export const nightAuditHistory = (
  _: Translator,
  locale: string,
  runs: readonly NightAuditRun[],
): TemplateResult => (
  <Section
    title={_('hospitality_core.nightAudit.section.history')}
    description={_('hospitality_core.nightAudit.section.historyHint')}
    body={
      runs.length
        ? dataTable(_, { columns: columns(_, locale), rows: [...runs], id: (run) => run.id })
        : emptyState(
            _('hospitality_core.nightAudit.empty.runs'),
            _('hospitality_core.nightAudit.empty.runsHint'),
          )
    }
  />
)
