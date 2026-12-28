import type { IslandProps } from '@faifoapp/ketjs-view'
import type { SearchFilterConfig, FaifoTableLabels, FaifoTableServerProps } from 'faifo-design'
import type { PagedQuery, PagedAnswer } from '../../../../ui/client/paged-collection-store.ts'
import type { PricelistRow } from '../shared.ts'
import { inScope } from '../../../../ui/scope.ts'
export const LIST_PATH = '/admin/pricing/pricelists'
export type Query = PagedQuery & { href: string }
export type Answer = PagedAnswer<Query> & {
  rows: PricelistRow[]
  search: SearchFilterConfig
  isEmpty: boolean
  groups?: FaifoTableServerProps<PricelistRow>['groups']
  sort: Record<string, { href: string; direction?: 'asc' | 'desc' }>
  previous?: string
  next?: string
}
export type Props = IslandProps & {
  key: string
  source: string
  query: Query
  search: SearchFilterConfig
  labels: FaifoTableLabels & Record<string, string>
}
const positive = (value: string | null, fallback: number) =>
  value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0
    ? Number(value)
    : fallback
export function queryFromUrl(url: URL): Query {
  const clean = new URL(url)
  for (const name of ['create', 'dialog', 'dialogId', 'returnTo']) clean.searchParams.delete(name)
  const page = positive(clean.searchParams.get('page'), 1)
  const pageSize = Math.min(100, positive(clean.searchParams.get('pageSize'), 50))
  if (page === 1) clean.searchParams.delete('page')
  else clean.searchParams.set('page', String(page))
  // Defaults stay out of the address, so a saved or shared list link reads as the user left it.
  if (pageSize === 50) clean.searchParams.delete('pageSize')
  else clean.searchParams.set('pageSize', String(pageSize))
  return { href: `${clean.pathname}${clean.search}`, q: clean.searchParams.get('q') ?? '', page, pageSize }
}
/** The create form over the list as it is filtered and sorted now, so closing it comes back to that. */
export const createHref = (listHref: string): string => {
  const url = new URL(listHref, 'http://ket.local')
  url.searchParams.set('create', '1')
  return `${url.pathname}${url.search}`
}
export function recordBack(url: URL): string {
  const target = url.searchParams.get('returnTo')
  if (target) {
    try {
      const back = new URL(target, url)
      if (back.origin === url.origin && back.pathname === LIST_PATH) return `${back.pathname}${back.search}`
    } catch {}
  }
  return inScope(url, LIST_PATH)
}
