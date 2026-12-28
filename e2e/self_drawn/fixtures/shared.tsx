import { copyScope } from 'faifosuite/page-client'
// What the server and the browser of this trial share: the query of the list and its address.
export type TrialQuery = { q: string; page: number; pageSize: number }
export type TrialItem = { id: string; title: string; revision: number }
export type TrialPage = {
  query: TrialQuery
  rows: TrialItem[]
  total: number
  page: number
  pages: number
  counts: Record<string, never>
}

export const queryOf = (url: URL): TrialQuery => ({
  q: url.searchParams.get('q') ?? '',
  page: Math.max(1, Math.trunc(Number(url.searchParams.get('page'))) || 1),
  pageSize: 10,
})

export const listHref = (query: TrialQuery, from: URL): string => {
  const url = copyScope(from, new URL('/trial', from))
  if (query.q) url.searchParams.set('q', query.q)
  if (query.page > 1) url.searchParams.set('page', String(query.page))
  return url.pathname + url.search
}
