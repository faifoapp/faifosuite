import { listBack } from '../../ui/list-return.ts'
import { copyScope } from '../../ui/scope.ts'

const relative = (url: URL) => url.pathname + url.search

/** An address opened from a list, which its way back returns to as it was searched. */
export function fromStockList(source: URL, path: string) {
  const target = copyScope(source, new URL(path, source))
  target.searchParams.set('returnTo', relative(source))
  return relative(target)
}

export function stockRecordHref(source: URL, collection: string, id: string | null, keepCollection = false) {
  const path = `${collection}/${encodeURIComponent(id ?? 'new')}`
  if (keepCollection && source.pathname === collection) return fromStockList(source, path)
  return relative(copyScope(source, new URL(path, source)))
}

/** The way back from a stock record: the list it was opened from, or the plain one. */
export const stockRecordBack = listBack
