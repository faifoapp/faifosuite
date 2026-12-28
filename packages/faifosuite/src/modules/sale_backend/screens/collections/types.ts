// The shapes of the collections workspace: what the read answers and what the island is given. No runtime.

import type { Row } from '@faifoapp/ketjs'
import type { ScreenProps } from '../../../../ui/client/screen-island.tsx'
import type { CollectionAction } from './forms.ts'

export type CollectionsProps = ScreenProps

/** What the links of the workspace carry: the scope, and the query the actions inherit. */
export type CollectionLinks = {
  /** The language, companies and branches of the address, as a query string. */
  scope: string
  /** The `id`, `fundId`, `orderId` and `transactionId` of the address, which an action link inherits. */
  inherited: Record<string, string>
  /** The address of the workspace itself, which its filters start from. */
  page: string
  filter: { fundId: string; state: string }
  previous: string | null
  next: string | null
}

export type CollectionsAnswer = {
  lang: 'vi' | 'en'
  messages: Record<string, string>
  /** `sale.getCollectionWorkspace`, as it answers. */
  data: Row
  /** Which actions the reader may open: the function behind each one is allowed for them. */
  permissions: Record<CollectionAction, boolean>
  canProof: boolean
  links: CollectionLinks
}
