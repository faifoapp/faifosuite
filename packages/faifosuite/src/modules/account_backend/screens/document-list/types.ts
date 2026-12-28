import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn, RowListProps } from '../../../../ui/client/row-list-island.tsx'
import type { RowListSpec } from '../../../backend/row-list.ts'
import type { RowListSearchOptions } from '../../../backend/row-list-read.ts'
import type { GuideData } from '../guide-data.ts'

export type Request = Parameters<Route>[1]
export type DocumentRow = Record<string, unknown> & { id: string }

/** What one list of documents is: where it lives, what it reads and how a row looks. */
export type DocumentList = {
  path: string
  /** The function that reads it; whoever may not call it sees neither page nor rows. */
  read: string
  /** The function its new form ends in; the button shows to whoever may call it. */
  create: string
  /** Names the list's regions, its search bar and its table. */
  marker: string
  barName: string
  bodyId: string
  search: RowListSpec
  words: { title: string; create: string; empty: string; emptyHint: string }
  /** The page a row opens, `{id}` filled by the row's `idField` (its own id when unnamed). */
  open: { path: string; idField?: string }
  columns: (_: Translator, ctx: ServeContext, url: URL, req: Request) => Promise<RowListColumn[]>
  fieldChoices: (_: Translator) => NonNullable<RowListSearchOptions['fieldChoices']>
  groupLabel: (_: Translator, key: string, value: unknown) => string
  /** What `read` takes to hold the collection, before the URL narrows it. */
  readArgs: (target: URL) => Record<string, unknown>
  view: (_: Translator, row: DocumentRow) => FaifoTableRow
  /** The totals under the table, over the whole collection as `read` counted it. */
  summary: (_: Translator, totals: Record<string, unknown>, extra: string | null) => string
  /** A total `read` does not hold, for whoever may read it. */
  extraTotal?: (_: Translator, ctx: ServeContext, url: URL, req: Request) => Promise<string | null>
  /** Adds what only the shown rows need, once they are known. */
  complete?: (
    rows: FaifoTableRow[],
    ctx: ServeContext,
    url: URL,
    req: Request,
  ) => Promise<Map<string, Record<string, unknown>>>
}

/** Everything the list draws with, as plain data. */
export type DocumentListData = {
  title: string
  list: RowListProps
  help: GuideData | null
}
