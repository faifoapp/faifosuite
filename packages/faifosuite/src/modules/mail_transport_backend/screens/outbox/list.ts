import type { WorkList } from '../../../mail_backend/screens/shared/work-list-shape.ts'
import { DELIVERY_STATES } from '../../../mail_transport/types.ts'
import { outboxColumns, outboxRow } from './components/columns.ts'
import { DELIVERY_KIND, OUTBOX_MARKER, OUTBOX_PATH, OUTBOX_READ_PATH } from './paths.ts'

export const outboxList: WorkList = {
  path: OUTBOX_PATH,
  readPath: OUTBOX_READ_PATH,
  marker: OUTBOX_MARKER,
  kind: DELIVERY_KIND,
  fn: 'mail_transport.searchOutbox',
  facet: {
    param: 'state',
    options: [
      { id: 'all', value: null, label: 'mail_transport_backend.filter.all' },
      ...DELIVERY_STATES.map((state) => ({
        id: state,
        value: state,
        label: `mail_transport_backend.state.${state}`,
      })),
    ],
    widest: null,
    input: (value) => (value ? { state: value } : {}),
  },
  words: {
    search: 'mail_transport_backend.search',
    placeholder: 'mail_transport_backend.placeholder',
    filter: 'mail_transport_backend.filter.label',
  },
  labels: (_) => ({
    empty: _('mail_transport_backend.empty'),
    emptyHint: _('mail_transport_backend.emptyHint'),
    announce: _('mail_transport_backend.announce'),
    announceNone: _('mail_transport_backend.noMatch'),
    noMatch: _('mail_transport_backend.noMatch'),
    noMatchHint: _('mail_transport_backend.noMatchHint'),
    clearFilters: _('mail_transport_backend.filter.showAll'),
  }),
  columns: outboxColumns,
  row: outboxRow,
}
