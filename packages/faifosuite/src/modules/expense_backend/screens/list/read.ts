// The expense list's rows for its URL. The ledger is read whole and narrowed in memory: a row's branch and
// category names and its total are worked out by `expense.listExpenses`, and all of them are searched,
// grouped or sorted by.
import type { Row, Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { sameScope } from '../../../../ui/scope.ts'
import { loadCollectionRows } from '../../../backend/collection-search.ts'
import { rowListAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import type { RowListAnswer, RowListSearchOptions } from '../../../backend/row-list-read.ts'
import { LIST02_COLUMNS, expenseRow } from './columns.ts'
import { currentExpenseUrl, expenseListSearch } from './search.ts'
import { LIST_PATH } from './shared.ts'

type Request = Parameters<Route>[1]

/** The most rows one `expense.listExpenses` call answers. */
const BATCH = 1000

/** The bar calls nothing: a reader who may open the list may filter it, with no grant beyond it. */
export const expenseBar = (_: Translator): RowListSearchOptions => ({
  name: 'expense-filter',
  bodyId: 'expense-list',
  labels: { searchPlaceholder: _('expense.search') },
})

export const expenseTarget = (url: URL, href: unknown): URL | null => {
  const target = rowListTarget(url, href, LIST_PATH)
  if (!target || !sameScope(target, url)) return null
  target.searchParams.delete('returnTo')
  return currentExpenseUrl(target)
}

const groupLabel = (_: Translator, key: string, value: unknown): string => {
  const word = String(value ?? '')
  if (!word) return _('backend.chrome.groupEmpty')
  if (key === 'document') return _(`expense.${word}`)
  return key === 'state' || key === 'source' ? _(`expense.${key}_${word}`) : word
}

export const readExpenses = async (
  ctx: ServeContext,
  url: URL,
  req: Request,
  href: unknown,
): Promise<RowListAnswer | null | undefined> => {
  const target = expenseTarget(url, href)
  if (!target) return undefined
  if (!(await ctx.allows('expense.listExpenses', url, req))) return null
  const _ = ctx.translate(ctx.localeOf(url, req))
  const rows = await loadCollectionRows(
    async (page) => ((await ctx.call('expense.listExpenses', page, url, req)) as { rows: Row[] }).rows,
    BATCH,
  )
  const answer = await rowListAnswer(ctx, url, req, {
    spec: expenseListSearch,
    rows,
    target,
    view: (row) => expenseRow(_, row),
    groupLabel: (key, value) => groupLabel(_, key, value),
    search: expenseBar(_),
  })
  return target.searchParams.getAll('preset').includes('list02')
    ? { ...answer, columns: LIST02_COLUMNS }
    : answer
}
