import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Notice, RecordForm, badge } from '../../../../ui/page-kit.ts'
import type { Column } from '../../../../ui/page-kit.ts'
import { formatDateTime } from '../../../../ui/format.ts'

export type StayNoticeRow = {
  id: string
  propertyId: string
  stayId: string
  stayGuestId: string
  state: string
  reason?: string | null
  dueAt: string
  guestName: string
  documentType?: string | null
  documentLast4?: string | null
  issueCodes: string[]
  attempt: number
  preparedAt?: string | null
  submissionChannel?: string | null
  submittedAt?: string | null
  submittedBy?: string | null
  receiptRef?: string | null
  confirmedAt?: string | null
  confirmedBy?: string | null
}

export const stayNoticeFeedback = (_: Translator, state?: string | null): TemplateResult | null => {
  if (state === 'refreshed' || state === 'submitted' || state === 'confirmed')
    return (
      <Notice
        title={_(`hospitality_core.stayNotice.feedback.${state}`)}
        message={_(`hospitality_core.stayNotice.feedback.${state}Hint`)}
        tone="positive"
      />
    )
  if (state === 'invalid')
    return (
      <Notice
        title={_('hospitality_core.feedback.invalid')}
        message={_('hospitality_core.stayNotice.feedback.invalidHint')}
        tone="danger"
      />
    )
  return null
}

export const stayNoticeStateTone = (state: string): 'danger' | 'warning' | 'info' | 'positive' =>
  state === 'attention'
    ? 'danger'
    : state === 'ready'
      ? 'warning'
      : state === 'submitted'
        ? 'info'
        : 'positive'

export const stayNoticeDocument = (_: Translator, row: StayNoticeRow): string => {
  if (!row.documentType || !row.documentLast4) return _('hospitality_core.stayNotice.value.missing')
  return `${_(`hospitality_core.document.${row.documentType}`)} · •••• ${row.documentLast4}`
}

export const stayNoticeIssues = (_: Translator, row: StayNoticeRow): string =>
  row.issueCodes.length
    ? row.issueCodes.map((item) => _(`hospitality_core.stayNotice.issue.${item}`)).join(', ')
    : _('hospitality_core.stayNotice.value.complete')

export const stayNoticeColumns = (
  _: Translator,
  locale: string,
  timezone: string,
): Array<Column<StayNoticeRow>> => [
  {
    key: 'guest',
    label: _('hospitality_core.stayNotice.col.guest'),
    cell: (row) => row.guestName,
    priority: 'primary',
    kind: 'person',
  },
  {
    key: 'document',
    label: _('hospitality_core.stayNotice.col.document'),
    cell: (row) => stayNoticeDocument(_, row),
    priority: 'secondary',
    kind: 'identifier',
  },
  {
    key: 'due',
    label: _('hospitality_core.stayNotice.col.due'),
    cell: (row) =>
      formatDateTime(locale, new Date(row.dueAt), {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone,
      }),
    priority: 'secondary',
    kind: 'date',
  },
  {
    key: 'state',
    label: _('hospitality_core.col.status'),
    cell: (row) => badge(_(`hospitality_core.stayNotice.state.${row.state}`), stayNoticeStateTone(row.state)),
    kind: 'status',
  },
  {
    key: 'issues',
    label: _('hospitality_core.stayNotice.col.readiness'),
    cell: (row) => stayNoticeIssues(_, row),
    priority: 'tertiary',
    optional: true,
  },
]

export const stayNoticeHref = (
  locale: string,
  propertyId: string,
  state: string,
  noticeId: string,
): string => {
  const query = new URLSearchParams({ lang: locale, property: propertyId, notice: noticeId })
  if (state !== 'all') query.set('state', state)
  return `/admin/hospitality/stay-notices?${query.toString()}`
}

export const stayNoticeAction = (
  _: Translator,
  selected: StayNoticeRow,
  locale: string,
  propertyId: string,
  state: string,
): TemplateResult | null => {
  const hidden = {
    lang: locale,
    id: selected.id,
    stayId: selected.stayId,
    property: propertyId,
    state,
  }
  if (selected.state === 'attention')
    return (
      <RecordForm
        action="/admin/hospitality/stay-notices"
        method="post"
        submit={_('hospitality_core.stayNotice.action.refresh')}
        submitVariant="secondary"
        hidden={{ ...hidden, operation: 'refresh' }}
        fields={[]}
      />
    )
  if (selected.state === 'ready')
    return (
      <RecordForm
        action="/admin/hospitality/stay-notices"
        method="post"
        submit={_('hospitality_core.stayNotice.action.recordSubmission')}
        submitVariant="primary"
        hidden={{ ...hidden, operation: 'record-submission' }}
        fields={[
          {
            name: 'reason',
            label: _('hospitality_core.stayNotice.field.reason'),
            type: 'select',
            value: selected.reason,
            required: true,
            options: [
              { value: '', label: _('hospitality_core.stayNotice.reason.select') },
              ...['tourism', 'business', 'family', 'other'].map((value) => ({
                value,
                label: _(`hospitality_core.stayNotice.reason.${value}`),
              })),
            ],
          },
          {
            name: 'channel',
            label: _('hospitality_core.stayNotice.field.channel'),
            type: 'select',
            required: true,
            options: ['online', 'vneid', 'email', 'phone', 'software'].map((value) => ({
              value,
              label: _(`hospitality_core.stayNotice.channel.${value}`),
            })),
          },
          {
            name: 'evidenceRef',
            label: _('hospitality_core.stayNotice.field.evidenceRef'),
            help: _('hospitality_core.stayNotice.field.evidenceRefHint'),
            required: true,
          },
        ]}
      />
    )
  if (selected.state === 'submitted')
    return (
      <RecordForm
        action="/admin/hospitality/stay-notices"
        method="post"
        submit={_('hospitality_core.stayNotice.action.confirm')}
        submitVariant="primary"
        hidden={{ ...hidden, operation: 'confirm' }}
        fields={[
          {
            name: 'receiptRef',
            label: _('hospitality_core.stayNotice.field.receiptRef'),
            value: selected.receiptRef,
            required: true,
          },
        ]}
      />
    )
  return null
}
