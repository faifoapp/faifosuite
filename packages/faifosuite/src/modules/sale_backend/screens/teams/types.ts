// The shapes the sales teams group passes between its server read, its list islands and its modal.

import type { Row } from '@faifoapp/ketjs'
import type { CatalogAnswer, CatalogProps, CatalogQuery } from '../shared/catalog-types.ts'
export type TeamRow = Row & {
  id: string
  name: string
  leaderName: string
  memberCount: number
  monthlyTarget: string
  active: boolean
  editHref: string
}
export type TeamQuery = CatalogQuery
export type TeamAnswer = CatalogAnswer<TeamRow, 'active' | 'archived' | 'all'>
export type TeamProps = CatalogProps
export type TeamModalData = {
  lang: 'vi' | 'en'
  record: {
    id: string
    name: string
    leaderId: string
    memberIds: string[]
    monthlyTarget: string
    active: boolean
    revisionId: string
  }
  display: { leaderName: string; memberNames: string; monthlyTarget: string }
  choices: { salespeople: Array<{ id: string; name: string }> }
  permissions: { edit: boolean; lifecycle: boolean }
}
