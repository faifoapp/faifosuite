import type { Row, Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../../ui/client/row-list-island.tsx'
import { excerpt, instant, words } from '../../shared/format.ts'
import type { RowWords } from '../../shared/work-list-shape.ts'

const KINDS = ['comment', 'note', 'system', 'email'] as const

/** What a notification is called: its subject, else the record it is about. */
export const notificationTitle = (_: Translator, row: Row): string =>
  words(row, 'subject') || words(row, 'targetName') || _('mail_backend.inbox.message')

export const inboxColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'title',
    label: _('mail_backend.field.title'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'title' },
  },
  {
    key: 'body',
    label: _('mail_backend.field.body'),
    priority: 'secondary',
    width: 'wide',
    format: { kind: 'text', field: 'body' },
  },
  {
    key: 'kind',
    label: _('mail_backend.field.kind'),
    format: {
      kind: 'status',
      field: 'kind',
      tones: Object.fromEntries(
        KINDS.map((kind) => [kind, { label: _(`mail_backend.kind.${kind}`), tone: 'neutral' as const }]),
      ),
    },
  },
  { key: 'at', label: _('mail_backend.field.at'), format: { kind: 'text', field: 'at' } },
  {
    key: 'state',
    label: _('mail_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: {
        unread: { label: _('mail_backend.state.unread'), tone: 'info' },
        read: { label: _('mail_backend.state.read'), tone: 'neutral' },
      },
    },
  },
]

export const inboxRow = (row: Row, own: RowWords): FaifoTableRow => ({
  id: words(row, 'id'),
  title: notificationTitle(own._, row),
  body: excerpt(row.body),
  kind: words(row, 'kind'),
  at: instant(own, row.createdAt),
  state: row.readAt == null ? 'unread' : 'read',
})
