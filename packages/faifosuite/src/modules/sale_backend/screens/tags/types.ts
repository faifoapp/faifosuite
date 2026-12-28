// The shapes the sales tag group passes between its server read, its list island and its modal.

import type { Row } from '@faifoapp/ketjs'
import type { CatalogAnswer, CatalogProps, CatalogQuery } from '../shared/catalog-types.ts'
export type TagRow = Row & { id: string; name: string; active: boolean; orderCount: number; editHref: string }
export type TagQuery = CatalogQuery
export type TagAnswer = CatalogAnswer<TagRow, 'active' | 'archived' | 'all'>
export type TagProps = CatalogProps
export type TagModalData = {
  lang: 'vi' | 'en'
  record: { id: string; name: string; active: boolean; revisionId: string }
  permissions: { edit: boolean; lifecycle: boolean }
  usage: { orders: number }
}
