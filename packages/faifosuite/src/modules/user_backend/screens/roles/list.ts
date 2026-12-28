import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableColumn, FaifoTableRow, SearchFilterConfig } from 'faifo-design'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import type { RowListSearchOptions } from '../../../backend/row-list-read.ts'
import type { RoleRow } from '../types.ts'

export const ROLE_BAR = 'user-roles-filter'

export type RoleListRow = RoleRow

export const roleGridColumns = (_: Translator): FaifoTableColumn[] => [
  {
    key: 'name',
    label: _('user_backend.field.name'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'name' },
  },
  {
    key: 'description',
    label: _('user_backend.field.description'),
    wrap: true,
    format: { kind: 'text', field: 'description' },
  },
  {
    key: 'assignments',
    label: _('user_backend.access.assignments'),
    align: 'end',
    format: { kind: 'number', field: 'assignmentCount' },
  },
  {
    key: 'areas',
    label: _('user_backend.roles.permissionsTitle'),
    align: 'end',
    format: { kind: 'number', field: 'bundleCount' },
  },
  {
    key: 'health',
    label: _('user_backend.access.health'),
    format: {
      kind: 'status',
      field: 'health',
      tones: {
        healthy: { label: _('user_backend.roles.healthy'), tone: 'positive' },
        stale: { label: _('user_backend.roles.stale'), tone: 'warning' },
      },
    },
  },
]

/** The JSON row the island draws. A role no template owns has no area count. */
export const roleGridRow = (row: RoleRow): FaifoTableRow => ({
  id: row.id,
  name: row.name,
  description: row.description || '—',
  assignmentCount: row.assignmentCount ?? 0,
  bundleCount: row.bundleCount ?? null,
  health: row.healthIssues?.length ? 'stale' : 'healthy',
})

/** The roles list's bar: what it is called and the functions it applies and saves through. */
export const roleListBarOptions = (_: Translator): RowListSearchOptions => ({
  name: ROLE_BAR,
  bodyId: 'user-roles-list',
  functions: {
    apply: 'user_backend.applySearchFilter',
    saveFavorite: 'user_backend.saveSearchFavorite',
    deleteFavorite: 'user_backend.deleteSearchFavorite',
    setDefaultFavorite: 'user_backend.setDefaultSearchFavorite',
  },
  labels: { searchPlaceholder: _('user_backend.search.roles') },
})

/** The roles list's islands: a role opens in its record modal over the list. */
export const roleListProps = (
  _: Translator,
  options: { href: string; read: string; bar: SearchFilterConfig; pin?: string[] },
): RowListProps => ({
  read: options.read,
  href: options.href,
  marker: 'user-roles-list',
  lang: _.locale === 'en' ? 'en' : 'vi',
  columns: roleGridColumns(_).map((column) => ({
    ...column,
    ...(column.key === 'name' ? { sortKey: 'name' } : {}),
    ...(column.key === 'assignments' ? { sortKey: 'assignmentCount' } : {}),
  })),
  labels: rowListLabels(_, {
    empty: _('user_backend.roles.empty'),
    emptyHint: _('user_backend.roles.emptyHint'),
    noMatch: _('user_backend.roles.noMatch'),
    announce: _('user_backend.roles.announce'),
    announceNone: _('user_backend.roles.announceNone'),
  }),
  controls: { kind: 'bar', config: options.bar },
  open: { kind: 'record', record: 'user.role' },
  chooseColumns: true,
  ...(options.pin ? { pin: options.pin } : {}),
})
