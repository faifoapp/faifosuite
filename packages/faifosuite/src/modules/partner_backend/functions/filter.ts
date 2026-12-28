import { defineFn } from '@faifoapp/ketjs'
import type { Ctx, FnSpec, Row } from '@faifoapp/ketjs'
import { copyScope } from '../../../ui/scope.ts'
import { LIST_PATH, PARTNER_GROUPS, PARTNER_ROLES, SORT_PARAMS } from '../paths.ts'

type Facet = { id: string; type: string; label: string }

const oneOf = <T extends string>(values: readonly T[], id: string): id is T =>
  (values as readonly string[]).includes(id)

/**
 * The list address for what the search bar holds.
 *
 * The bar calls it through `/_ket/fn/`, which hands a handler a data `Ctx` with no translator
 * and no route, so it only computes: the parameters the list's own read understands (`q`, `role`,
 * `archived`, `groupBy`), the language and the columns, and from `returnTo`, the address the list
 * shows now, the order and the company and branch scope.
 */
export function applyFilterHandler(_ctx: Ctx, a: Row) {
  const facets = Array.isArray(a.facets) ? (a.facets as Facet[]) : []
  // The UI holds old and newly selected chips until the navigation below
  // completes. The newest compatible facet is the user's latest intent.
  const latest = (matches: (facet: Facet) => boolean) => [...facets].reverse().find(matches)
  const search =
    latest((facet) => facet.type === 'field')?.label ?? (typeof a.query === 'string' ? a.query.trim() : '')
  const role = latest((facet) => facet.type === 'filter' && oneOf(PARTNER_ROLES, facet.id))?.id
  const archived = facets.some((facet) => facet.type === 'filter' && facet.id === 'archived')
  const group = latest((facet) => facet.type === 'groupBy' && oneOf(PARTNER_GROUPS, facet.id))?.id

  const next = new URL(LIST_PATH, 'http://ket.local')
  if (search) next.searchParams.set('q', search)
  if (role) next.searchParams.set('role', role)
  if (archived) next.searchParams.set('archived', '1')
  if (group) next.searchParams.set('groupBy', group)
  if (a.lang) next.searchParams.set('lang', String(a.lang))
  if (a.cols) next.searchParams.set('cols', String(a.cols))
  if (typeof a.returnTo === 'string' && a.returnTo.startsWith(LIST_PATH)) {
    const current = new URL(a.returnTo, next)
    if (current.origin === next.origin && current.pathname === LIST_PATH) {
      for (const name of SORT_PARAMS) {
        const value = current.searchParams.get(name)
        if (value) next.searchParams.set(name, value)
      }
      copyScope(current, next)
    }
  }
  return { href: `${next.pathname}${next.search}` }
}

export const filterFunctions: Record<string, FnSpec> = {
  applyFilter: defineFn({
    input: {
      query: 'text?',
      facets: 'json?',
      filters: 'json?',
      groupBy: 'json?',
      favoriteId: 'text?',
      customFilters: 'json?',
      lang: 'text?',
      cols: 'text?',
      returnTo: 'text?',
    },
    output: { href: 'text' },
    effects: [],
    handler: applyFilterHandler,
  }),
}
