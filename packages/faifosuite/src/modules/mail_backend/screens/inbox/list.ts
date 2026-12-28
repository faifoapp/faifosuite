import type { WorkList } from '../shared/work-list-shape.ts'
import { inboxColumns, inboxRow } from './components/columns.ts'
import { INBOX_MARKER, INBOX_PATH, INBOX_READ_PATH, NOTIFICATION_KIND } from './paths.ts'

export const inboxList: WorkList = {
  path: INBOX_PATH,
  readPath: INBOX_READ_PATH,
  marker: INBOX_MARKER,
  kind: NOTIFICATION_KIND,
  fn: 'mail.searchInbox',
  facet: {
    param: 'unreadOnly',
    options: [
      { id: 'unread', value: null, label: 'mail_backend.filter.unread' },
      { id: 'all', value: 'false', label: 'mail_backend.filter.all' },
    ],
    widest: 'false',
    input: (value) => ({ unreadOnly: value !== 'false' }),
  },
  words: {
    search: 'mail_backend.inbox.search',
    placeholder: 'mail_backend.inbox.placeholder',
    filter: 'mail_backend.filter.label',
  },
  labels: (_) => ({
    empty: _('mail_backend.inbox.empty'),
    emptyHint: _('mail_backend.inbox.emptyHint'),
    announce: _('mail_backend.inbox.announce'),
    announceNone: _('mail_backend.inbox.noMatch'),
    noMatch: _('mail_backend.inbox.noMatch'),
    noMatchHint: _('mail_backend.inbox.noMatchHint'),
    clearFilters: _('mail_backend.filter.showAll'),
  }),
  columns: inboxColumns,
  row: inboxRow,
}
