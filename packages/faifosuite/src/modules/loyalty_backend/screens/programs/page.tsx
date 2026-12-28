import type { Translator } from '@faifoapp/ketjs'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  badge,
  collectionTable,
  inFrameScope,
  linkButton,
  prepareCollectionTable,
  stack,
} from '../../../../ui/page-kit.ts'
import { ListScreenFrame } from '../page-frame.tsx'
import { listFrame, type ListChromeData } from '../list-chrome.ts'
import { empty, figure, labelOf, statRow, type AnyRow } from '../shared.tsx'

/** Where a program stands in its own calendar. */
const programStateBadge = (_: Translator, program: AnyRow) => {
  if (program.phase === 'draft') return badge(_('loyalty_backend.state.draft'), 'neutral')
  if (program.state)
    return badge(
      _(`loyalty_backend.state.${String(program.state)}`),
      program.state === 'running' ? 'positive' : 'neutral',
    )
  //  is what this module's own archive action writes, so that is
  // what the badge says. A program the operator paused and one they retired are
  // the same row here, and inventing a second word for it would claim otherwise.
  if (!program.active) return badge(_('loyalty_backend.state.archived'), 'neutral', 'archived')
  const at = new Date().toISOString()
  if (program.dateFrom && String(program.dateFrom) > at)
    return badge(_('loyalty_backend.state.upcoming'), 'info', 'upcoming')
  if (program.dateTo && String(program.dateTo) < at)
    return badge(_('loyalty_backend.state.ended'), 'neutral', 'ended')
  return badge(_('loyalty_backend.state.running'), 'positive', 'running')
}

/** The window a program runs in, or that it never closes. */
const periodOf = (_: Translator, program: AnyRow): string => {
  const day = (value: unknown) => (value ? String(value).slice(0, 10) : null)
  const start = day(program.startDate ?? program.dateFrom)
  const end = day(program.endDate ?? program.dateTo)
  if (!start && !end) return _('loyalty_backend.period.always')
  if (start && !end) return _('loyalty_backend.period.from', { date: start })
  if (!start && end) return _('loyalty_backend.period.until', { date: end })
  return `${start} → ${end}`
}

/** The channels a program is sold through, named rather than counted. */
const channelsOf = (_: Translator, program: AnyRow): string =>
  [
    program.availableSale && _('loyalty_backend.channel.sale'),
    program.availablePos && _('loyalty_backend.channel.pos'),
    program.portalVisible && _('loyalty_backend.channel.portal'),
  ]
    .filter(Boolean)
    .join(' · ') || '—'

/**
 * The programs, and where each one stands today.
 *
 * A program is not simply on or off. One that starts next month and one that
 * finished last week are both not running now and mean opposite things, so the
 * figures above count them apart and the badge in the row says which is which
 * without anyone opening it.
 */
export type ProgramsPageData = ListChromeData & { programs: AnyRow[]; totals: AnyRow }

export const programsPageView: ClientPageView<ProgramsPageData> = (_, frame, data) => {
  const { programs, totals } = data
  const collection = prepareCollectionTable(
    _,
    listFrame(frame, data),
    {
      rows: programs,
      rowHref: (row) => inFrameScope(frame, `/admin/loyalty/programs/${encodeURIComponent(String(row.id))}`),
      rowLink: false,
      id: (row) => String(row.id),
      columns: [
        {
          key: 'name',
          label: _('loyalty_backend.field.name'),
          cell: (row) => String(row.name),
          priority: 'primary',
        },
        {
          key: 'type',
          label: _('loyalty_backend.field.programType'),
          cell: (row) => badge(labelOf(_, 'programType', row.programType), 'info', String(row.programType)),
        },
        {
          key: 'period',
          label: _('loyalty_backend.field.period'),
          cell: (row) => periodOf(_, row),
          kind: 'date',
        },
        {
          key: 'trigger',
          label: _('loyalty_backend.field.trigger'),
          cell: (row) => labelOf(_, 'trigger', row.trigger),
        },
        {
          key: 'scope',
          label: _('loyalty_backend.field.availableOn'),
          cell: (row) => channelsOf(_, row),
        },
        {
          key: 'state',
          label: _('loyalty_backend.field.state'),
          cell: (row) => programStateBadge(_, row),
          kind: 'status',
        },
      ],
    },
    { paginate: false },
  )
  return (
    <ListScreenFrame
      translator={_}
      title={_('loyalty_backend.programs.title')}
      help="programs"
      frame={collection.frame}
      headerActions={linkButton({
        label: _('loyalty_backend.action.createProgram'),
        href: inFrameScope(frame, '/admin/loyalty/programs/new'),
        variant: 'primary',
      })}
      body={stack([
        statRow([
          {
            id: 'total',
            label: _('loyalty_backend.stat.programs'),
            value: figure(totals.total),
          },
          {
            id: 'draft',
            label: _('loyalty_backend.state.draft'),
            value: figure(totals.draft),
          },
          {
            id: 'running',
            label: _('loyalty_backend.stat.running'),
            value: figure(totals.running),
            tone: 'positive',
          },
          {
            id: 'upcoming',
            label: _('loyalty_backend.stat.upcoming'),
            value: figure(totals.upcoming),
            tone: 'info',
          },
          {
            id: 'archived',
            label: _('loyalty_backend.stat.archived'),
            value: figure(totals.archived),
            detail: _('loyalty_backend.stat.archivedHint'),
          },
          {
            id: 'ended',
            label: _('loyalty_backend.stat.ended'),
            value: figure(totals.ended),
          },
        ]),
        collection.table.rows.length ? collectionTable(_, collection.table) : empty(_),
      ])}
    />
  )
}
