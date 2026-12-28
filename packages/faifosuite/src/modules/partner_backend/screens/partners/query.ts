// The list's query as its address spells it: `q`, `role`, `archived=1`, `groupBy`, `page`, `cols` and
// the order in `sort` and `dir`. Grouped, `closed` names the folded groups and `page.<group>` a group's
// page. Saved addresses from before the client list keep working: none of these names changed.

import { LIST_PATH, PARTNER_GROUPS, PARTNER_ROLES, PARTNER_SORTS } from '../../paths.ts'
import { colsOf, pageOf, searchOf } from '../../../backend/paging.ts'
import { copyScope } from '../../../../ui/scope.ts'

type Group = (typeof PARTNER_GROUPS)[number]
type Sort = (typeof PARTNER_SORTS)[number]

export type PartnerQuery = {
  q: string
  role: string | null
  archived: boolean
  groupBy: Group | null
  sort: { key: Sort; dir: 'asc' | 'desc' }
  page: number
  cols: string[]
  /** Groups the reader folded; a group is open until then. */
  closed: string[]
}

const known = <T extends string>(values: readonly T[], value: string | null): T | null =>
  value !== null && (values as readonly string[]).includes(value) ? (value as T) : null

export const queryOf = (url: URL): PartnerQuery => ({
  q: searchOf(url) ?? '',
  role: known(PARTNER_ROLES, url.searchParams.get('role')),
  archived: url.searchParams.get('archived') === '1',
  groupBy: known(PARTNER_GROUPS, url.searchParams.get('groupBy')),
  sort: {
    key: known(PARTNER_SORTS, url.searchParams.get('sort')) ?? 'name',
    dir: url.searchParams.get('dir') === 'desc' ? 'desc' : 'asc',
  },
  page: pageOf(url),
  cols: colsOf(url),
  closed: (url.searchParams.get('closed') ?? '').split(',').filter(Boolean),
})

export const groupPageParam = (id: string): string => `page.${id}`

/** The page of one group, counted from one like the list's own. */
export const groupPageOf = (url: URL, id: string): number => {
  const value = Number(url.searchParams.get(groupPageParam(id)) ?? '1')
  return Number.isInteger(value) && value > 0 ? value : 1
}

/** `url` with these parameters changed; `null` or an empty value removes one. */
export const listHref = (url: URL, changes: Record<string, string | null>): string => {
  const next = new URL(url)
  for (const [name, value] of Object.entries(changes))
    if (value) next.searchParams.set(name, value)
    else next.searchParams.delete(name)
  return `${next.pathname}${next.search}`
}

/** What a change of order or filter starts over: the page, and the page of every group. */
export const firstPages = (url: URL): Record<string, null> =>
  Object.fromEntries(
    [...url.searchParams.keys()]
      .filter((name) => name === 'page' || name.startsWith('page.'))
      .map((name) => [name, null]),
  )

/** The list with no query: the language, the scope and the chosen columns stay. */
export const clearHref = (url: URL): string => {
  const bare = copyScope(url, new URL(LIST_PATH, url))
  const cols = url.searchParams.get('cols')
  if (cols) bare.searchParams.set('cols', cols)
  return `${bare.pathname}${bare.search}`
}
