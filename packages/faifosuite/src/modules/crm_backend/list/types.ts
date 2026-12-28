// What the CRM list islands are given and what their read answers.
import type { IslandProps } from '@faifoapp/ketjs-view'
import type { FaifoTableColumn } from 'faifo-design'
import type { RowListLabels } from '../../../ui/client/row-list-island.tsx'
import type { RowListAnswer } from '../../backend/row-list-read.ts'

/** The parameters a list's address holds; each screen keeps the names its links have always used. */
export type ListParams = {
  search: string
  page: { name: string; by: 'offset' | 'page' }
  /** Each holds one choice of the search bar's filters, which are named `<parameter>:<value>`. */
  filters: string[]
  /** Parameters that open something over the list: such an address is the page's, not the list's. */
  overlay: string[]
  /** Parameters that say which list this is, such as the batch its records came from. */
  pin: string[]
}

/** Every row carries where it opens; an empty one opens nothing. */
export type ListRow = Record<string, unknown> & { id: string; detailHref: string }
export type ListAnswer = Omit<RowListAnswer, 'rows' | 'groups'> & { rows: ListRow[]; groups: null }

export type CrmListProps = IslandProps & {
  /** One render of the page: its three islands share one store, a later render gets its own. */
  key: string
  read: string
  href: string
  marker: string
  lang: string
  params: ListParams
  columns: FaifoTableColumn[]
  labels: RowListLabels
  initial: ListAnswer
  createHref?: string | null
  /** The page has a dialog over the list, so Back and links belong to the page. */
  covered?: boolean
  /** Rows are checked into this form of the page's bulk bar; its `query` field follows the address. */
  selection?: { formId: string; fieldName?: string } | null
  /** Rows that stay checked, after a dialog over them was refused. */
  checked?: string[]
}
