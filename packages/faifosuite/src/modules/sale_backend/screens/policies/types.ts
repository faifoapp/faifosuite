// The shapes the invoicing policy group passes between its server read, its list island and its modal.

import type { Row } from '@faifoapp/ketjs'
import type { POLICY_SETTINGS } from './paths.ts'
import type { CatalogAnswer, CatalogProps, CatalogQuery } from '../shared/catalog-types.ts'
export type PolicySetting = (typeof POLICY_SETTINGS)[number]
export type PolicyRow = Row & {
  id: string
  defaultCode: string
  name: string
  categoryName: string
  type: string
  policy: string
  setting: PolicySetting
  editHref: string
}
export type PolicyQuery = CatalogQuery
export type PolicyAnswer = CatalogAnswer<PolicyRow, 'all' | PolicySetting>
export type PolicyProps = CatalogProps
export type PolicyModalData = {
  lang: 'vi' | 'en'
  record: {
    id: string
    name: string
    defaultCode: string
    categoryName: string
    type: string
    invoicePolicy: string
    setting: PolicySetting
    revisionId: string
  }
  /** The company default for goods (D20), named in the "follow the sales settings" choice. */
  goodsDefault: 'order' | 'delivery'
  permissions: { edit: boolean }
}
