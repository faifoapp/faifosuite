import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../../ui/client/row-list-island.tsx'
import { signInTime } from '../../../../user_backend/screens/sign-in-time.ts'
import type { IdentityRow } from '../types.ts'

export const providerName = (row: IdentityRow): string =>
  row.provider?.name || row.provider?.code || row.providerId
export const userName = (row: IdentityRow): string => row.user?.name || row.user?.login || row.userId
export const lastLogin = (_: Translator, row: IdentityRow): string =>
  row.lastLoginAt ? signInTime(_.locale, row.lastLoginAt) : _('oauth_backend.state.never')

export const identityColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'user',
    label: _('oauth_backend.field.user'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'user' },
    sortKey: 'user',
  },
  {
    key: 'provider',
    label: _('oauth_backend.field.provider'),
    priority: 'secondary',
    format: { kind: 'text', field: 'provider' },
  },
  {
    key: 'subject',
    label: _('oauth_backend.field.subject'),
    width: 'wide',
    format: { kind: 'text', field: 'subject' },
  },
  { key: 'email', label: _('oauth_backend.field.email'), format: { kind: 'text', field: 'email' } },
  {
    key: 'lastLogin',
    label: _('oauth_backend.field.lastLogin'),
    format: { kind: 'text', field: 'lastLogin' },
    sortKey: 'lastLoginAt',
  },
]

export const identityListRow =
  (_: Translator) =>
  (row: IdentityRow): FaifoTableRow => ({
    id: row.id,
    user: userName(row),
    provider: providerName(row),
    subject: row.subject,
    email: row.email || '—',
    lastLogin: lastLogin(_, row),
  })
