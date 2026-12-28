import type { Translator } from '@faifoapp/ketjs'
import type { SearchFacet, SearchFilterConfig } from '../../../backend/search-filter.ts'
import { searchFilterLabels } from '../../../backend/search-filter.ts'
import { PARTNER_GROUPS, PARTNER_ROLES } from '../../paths.ts'
import type { PartnerQuery } from './query.ts'

/** The search bar for one query: roles exclude one another, archived ones are added to either. */
export const partnerBar = (_: Translator, url: URL, query: PartnerQuery): SearchFilterConfig => {
  const roleLabel = (role: string) => _(`partner_backend.filter.${role}s`)
  const facets: SearchFacet[] = [
    ...(query.role ? [{ id: query.role, type: 'filter' as const, label: roleLabel(query.role) }] : []),
    ...(query.archived
      ? [{ id: 'archived', type: 'filter' as const, label: _('partner_backend.filter.includeArchived') }]
      : []),
    ...(query.groupBy
      ? [
          {
            id: query.groupBy,
            type: 'groupBy' as const,
            label: _(`partner_backend.groupBy.${query.groupBy}`),
          },
        ]
      : []),
  ]
  return {
    size: 'compact',
    name: 'partner-directory-filter',
    // Typed text narrows the list as it is typed and stays in the field instead of becoming a chip.
    applyOnInput: true,
    query: query.q,
    facets,
    filters: [
      ...PARTNER_ROLES.map((role) => ({
        id: role,
        label: roleLabel(role),
        active: query.role === role,
        group: 'role',
      })),
      {
        id: 'archived',
        label: _('partner_backend.filter.includeArchived'),
        active: query.archived,
        group: 'state',
      },
    ],
    groupBy: PARTNER_GROUPS.map((id) => ({
      id,
      label: _(`partner_backend.groupBy.${id}`),
      active: query.groupBy === id,
    })),
    maxGroupBy: 1,
    // This list saves no searches and has no rules of its own: the bar offers neither.
    capabilities: { favorites: false, customFilters: false },
    favorites: [],
    customFilterFields: [],
    labels: searchFilterLabels(_, {
      searchLabel: _('partner_backend.search.label'),
      searchPlaceholder: _('partner_backend.search.placeholder'),
    }),
    manager: {
      applyFunction: 'partner_backend.applyFilter',
      bodyId: 'partner-directory',
      applyInput: {
        lang: url.searchParams.get('lang') ?? undefined,
        cols: url.searchParams.get('cols') ?? undefined,
      },
    },
  }
}
