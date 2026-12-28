import type { Row, Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../../ui/client/row-list-island.tsx'
import { instant, words } from '../../../../mail_backend/screens/shared/format.ts'
import type { RowWords } from '../../../../mail_backend/screens/shared/work-list-shape.ts'

export const DELIVERY_TONES: Record<string, 'neutral' | 'info' | 'positive' | 'warning' | 'danger'> = {
  queued: 'info',
  sending: 'info',
  retryable: 'warning',
  sent: 'positive',
  failed: 'danger',
  cancelled: 'neutral',
}

/** Who a delivery goes to, by address; the hidden copies are never part of the answer. */
export const recipients = (row: Row): string =>
  (Array.isArray(row.to) ? row.to : [])
    .map((entry) =>
      entry && typeof entry === 'object'
        ? String((entry as { address?: unknown }).address ?? '')
        : String(entry),
    )
    .filter(Boolean)
    .join(', ')

export const deliveryTitle = (_: Translator, row: Row): string =>
  words(row, 'templateName') || _('mail_transport_backend.direct')

export const outboxColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'title',
    label: _('mail_transport_backend.field.title'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'title' },
  },
  {
    key: 'recipients',
    label: _('mail_transport_backend.field.recipients'),
    priority: 'secondary',
    format: { kind: 'text', field: 'recipients' },
  },
  {
    key: 'target',
    label: _('mail_transport_backend.field.target'),
    format: { kind: 'text', field: 'target' },
  },
  {
    key: 'attempts',
    label: _('mail_transport_backend.field.attempts'),
    align: 'end',
    width: 'narrow',
    format: { kind: 'number', field: 'attempts' },
  },
  {
    key: 'queuedAt',
    label: _('mail_transport_backend.field.queuedAt'),
    format: { kind: 'text', field: 'queuedAt' },
  },
  {
    key: 'state',
    label: _('mail_transport_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: Object.fromEntries(
        Object.entries(DELIVERY_TONES).map(([state, tone]) => [
          state,
          { label: _(`mail_transport_backend.state.${state}`), tone },
        ]),
      ),
    },
  },
]

export const outboxRow = (row: Row, own: RowWords): FaifoTableRow => ({
  id: words(row, 'id'),
  title: deliveryTitle(own._, row),
  recipients: recipients(row) || '—',
  target: words(row, 'targetName') || '—',
  attempts: Number(row.attempts ?? 0),
  queuedAt: instant(own, row.queuedAt),
  state: words(row, 'state'),
})
