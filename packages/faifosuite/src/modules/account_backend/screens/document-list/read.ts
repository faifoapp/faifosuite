// The rows of a document list, searched, filtered, grouped and paged for its URL.
//
// The list's own function (`account.listMoves`, `account.listPayments`) narrows, counts and pages in the
// database; this shapes its answer for the table.
import type { ServeContext } from '@faifoapp/ketjs'
import type { FaifoTableGroup, FaifoTableRow } from 'faifo-design'
import { ROW_LIST_PAGE_SIZE } from '../../../backend/row-list.ts'
import { rowListQueryAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import type { RowListAnswer, RowListSearchOptions } from '../../../backend/row-list-read.ts'
import { accountSearchFunctions } from '../../route-kit.ts'
import type { Translator } from '../../route-kit.ts'
import type { DocumentList, DocumentRow, Request } from './types.ts'

/**
 * The list's search bar, calling only what this reader may call. Presets, groups and typed text need no
 * function: without `apply` the bar writes the list's URL itself and offers no custom condition.
 */
export const documentBar = async (
  ctx: ServeContext,
  url: URL,
  req: Request,
  _: Translator,
  list: DocumentList,
): Promise<RowListSearchOptions> => {
  const { apply, ...favorites } = accountSearchFunctions
  const [applies, keeps] = await Promise.all([
    ctx.allows(apply, url, req),
    ctx.allows(favorites.saveFavorite, url, req),
  ])
  return {
    name: list.barName,
    bodyId: list.bodyId,
    ...(applies ? { functions: { apply, ...(keeps ? favorites : {}) } } : {}),
    fieldChoices: list.fieldChoices(_),
  }
}

const groupRows = (groups: readonly FaifoTableGroup[]): FaifoTableRow[] =>
  groups.flatMap((group) => [...(group.rows ?? []), ...groupRows(group.children ?? [])])

export const readDocuments =
  (list: DocumentList) =>
  async (
    ctx: ServeContext,
    url: URL,
    req: Request,
    href: unknown,
  ): Promise<RowListAnswer | null | undefined> => {
    const target = rowListTarget(url, href, list.path)
    if (!target) return undefined
    if (!(await ctx.allows(list.read, url, req))) return null
    const _ = ctx.translate(ctx.localeOf(url, req))
    const [search, extra] = await Promise.all([
      documentBar(ctx, url, req, _, list),
      list.extraTotal?.(_, ctx, url, req) ?? null,
    ])
    const answer = await rowListQueryAnswer(ctx, url, req, {
      spec: list.search,
      target,
      listFunction: list.read,
      listArgs: list.readArgs(target),
      groupPageSize: ROW_LIST_PAGE_SIZE,
      // A document's day is a calendar day, so no timezone moves it.
      timezone: 'UTC',
      view: (row) => list.view(_, row as DocumentRow),
      groupLabel: (key, value) => list.groupLabel(_, key, value),
      summary: (totals) => list.summary(_, totals, extra),
      search,
    })
    const shown = [...answer.rows, ...groupRows(answer.groups ?? [])]
    if (list.complete && shown.length) {
      const more = await list.complete(shown, ctx, url, req)
      for (const row of shown) Object.assign(row, more.get(String(row.id)))
    }
    return answer
  }
