import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../../ui/client/row-list-island.tsx'
import type { ProviderRow } from '../types.ts'

export const providerColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'name',
    label: _('oauth_backend.field.name'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'name' },
    sortKey: 'name',
  },
  {
    key: 'code',
    label: _('oauth_backend.field.code'),
    priority: 'secondary',
    format: { kind: 'text', field: 'code' },
    sortKey: 'code',
  },
  {
    key: 'issuer',
    label: _('oauth_backend.field.issuer'),
    width: 'wide',
    format: { kind: 'text', field: 'issuer' },
  },
  {
    key: 'provision',
    label: _('oauth_backend.field.autoProvision'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'provision',
      tones: {
        enabled: { label: _('oauth_backend.state.enabled'), tone: 'info' },
        disabled: { label: _('oauth_backend.state.disabled'), tone: 'neutral' },
      },
    },
  },
  {
    key: 'state',
    label: _('oauth_backend.field.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: {
        active: { label: _('oauth_backend.state.active'), tone: 'positive' },
        archived: { label: _('oauth_backend.state.archived'), tone: 'neutral' },
      },
    },
  },
]

export const providerListRow = (row: ProviderRow): FaifoTableRow => ({
  id: row.id,
  name: row.name,
  code: row.code,
  issuer: row.issuer,
  provision: row.autoProvision ? 'enabled' : 'disabled',
  state: row.active ? 'active' : 'archived',
})
