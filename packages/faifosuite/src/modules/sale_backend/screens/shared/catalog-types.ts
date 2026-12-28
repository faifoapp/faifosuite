// The shapes the Sales catalogs (tags, teams, invoicing policies) share between read, islands and page.
import type { Row } from '@faifoapp/ketjs'
import type { IslandProps } from '@faifoapp/ketjs-view'
import type { FaifoTableLabels } from 'faifo-design'
import type { PagedAnswer, PagedQuery } from '../../../../ui/client/paged-collection-store.ts'

export type CatalogRow = Row & { id: string; name: string; active?: boolean; editHref: string }
export type CatalogQuery = PagedQuery & { href: string }
export type CatalogAnswer<R extends CatalogRow, Facet extends string> = PagedAnswer<CatalogQuery> & {
  rows: R[]
  isEmpty: boolean
  counts: Record<Facet, number>
  previous?: string
  next?: string
}
export type CatalogProps = IslandProps & {
  key: string
  query: CatalogQuery
  source: string
  labels: FaifoTableLabels & Record<string, string>
}
