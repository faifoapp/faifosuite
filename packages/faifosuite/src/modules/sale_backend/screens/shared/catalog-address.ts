// A Sales catalog's address, read and written: the URL is the only state of the list. The parameters of the
// record modal (`record`, `dialog`, `create`) never enter it.
import type { CatalogQuery } from './catalog-types.ts'
import { copyScope } from '../../../../ui/scope.ts'

const positive = (value: unknown, fallback: number) =>
  Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : fallback

/** `kept` names the parameters of the read beside the page: `q` first, then its facet and its order. */
export const catalogAddress = (path: string, kept: readonly string[]) => {
  const query = (url: URL, pageSize?: number): CatalogQuery => {
    const clean = new URL(path, url)
    copyScope(url, clean)
    for (const key of kept) {
      const value = url.searchParams.get(key)
      if (value) clean.searchParams.set(key, value)
    }
    const page = positive(url.searchParams.get('page'), 1)
    const size = Math.min(100, positive(pageSize ?? url.searchParams.get('pageSize'), 50))
    if (page > 1) clean.searchParams.set('page', String(page))
    if (size !== 50) clean.searchParams.set('pageSize', String(size))
    return {
      href: `${clean.pathname}${clean.search}`,
      q: clean.searchParams.get('q') ?? '',
      page,
      pageSize: size,
    }
  }
  /** The list's address with these parameters changed; `null` removes one. */
  const href = (from: string, patch: Record<string, string | null>): string => {
    const url = new URL(from, 'http://ket.local')
    for (const [key, value] of Object.entries(patch))
      value == null ? url.searchParams.delete(key) : url.searchParams.set(key, value)
    return query(url).href
  }
  return { path, kept, query, href }
}
export type CatalogAddress = ReturnType<typeof catalogAddress>
