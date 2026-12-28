import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import type { AnyRow } from '../../../backend/screen.ts'

/** The columns of the directory; `withId` adds the one the reader asks for with `?cols=id`. */
export const partnerColumns = (_: Translator, withId: boolean): RowListColumn[] => [
  {
    key: 'name',
    label: _('partner_backend.field.name'),
    format: { kind: 'person', field: 'name' },
    priority: 'primary',
    width: 'wide',
    sortKey: 'name',
  },
  {
    key: 'kind',
    label: _('partner_backend.field.kind'),
    format: {
      kind: 'status',
      field: 'kind',
      tones: {
        company: { label: _('partner.kind.company'), tone: 'info' },
        person: { label: _('partner.kind.person'), tone: 'neutral' },
      },
    },
    kind: 'status',
    sortKey: 'kind',
  },
  {
    key: 'email',
    label: _('partner_backend.field.email'),
    format: { kind: 'text', field: 'email' },
    sortKey: 'email',
  },
  {
    key: 'phone',
    label: _('partner_backend.field.phone'),
    format: { kind: 'text', field: 'phone' },
    sortKey: 'phone',
  },
  {
    key: 'ref',
    label: _('partner_backend.field.ref'),
    format: { kind: 'identifier', field: 'ref' },
    sortKey: 'ref',
  },
  {
    key: 'state',
    label: _('partner_backend.field.state'),
    format: {
      kind: 'status',
      field: 'state',
      tones: {
        active: { label: _('partner_backend.state.active'), tone: 'positive' },
        archived: { label: _('partner_backend.state.archived'), tone: 'neutral' },
      },
    },
    kind: 'status',
  },
  ...(withId
    ? [
        {
          key: 'id',
          label: _('backend.table.id'),
          format: { kind: 'identifier' as const, field: 'id' },
          priority: 'tertiary' as const,
        },
      ]
    : []),
]

/** One partner as the table draws it. */
export const partnerRow = (row: AnyRow): FaifoTableRow => ({
  id: String(row.id),
  name: String(row.name),
  kind: String(row.kind),
  email: String(row.email ?? ''),
  phone: String(row.phone ?? ''),
  ref: String(row.ref ?? ''),
  state: row.active === false ? 'archived' : 'active',
})
