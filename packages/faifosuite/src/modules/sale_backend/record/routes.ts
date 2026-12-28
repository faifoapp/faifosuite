import { copyScope, SCOPE_KEYS } from '../../../ui/scope.ts'

/** On the document once the client can open a Sales page; rows are links from then on. */
export const SALES_PAGES_READY = 'data-sales-client-pages-ready'
export const SALES_COLLECTIONS = ['/admin/sales', '/admin/sales/quotations', '/admin/sales/orders']

export function saleScopeQuery(url: URL): string {
  return copyScope(url, new URL(url.origin)).search
}

export function saleDocumentOf(url: URL) {
  // Record modals use the shell to commit the address and notify the persistent island.
  if (url.searchParams.has('record')) return
  const match = /^\/admin\/sales\/(quotations|orders)\/([^/]+)$/.exec(url.pathname)
  if (!match) return
  try {
    return {
      collection: match[1] === 'quotations' ? '/admin/sales/quotations' : '/admin/sales/orders',
      id: decodeURIComponent(match[2]!),
    }
  } catch {
    return
  }
}

/**
 * Where a quotation or order page's Back goes: the list it was opened from (`returnTo`, only a
 * sales list of this origin), or else its own collection with the page's scope.
 */
export const saleRecordBack = (url: URL, collection: string) => {
  const fallback = new URL(collection + saleScopeQuery(url), url)
  const raw = url.searchParams.get('returnTo')
  if (raw) {
    try {
      const target = new URL(raw, url)
      if (target.origin === url.origin && SALES_COLLECTIONS.includes(target.pathname)) {
        for (const key of SCOPE_KEYS) {
          if (target.searchParams.has(key)) continue
          for (const value of url.searchParams.getAll(key)) target.searchParams.append(key, value)
        }
        return `${target.pathname}${target.search}${target.hash}`
      }
    } catch {
      /* Invalid return targets use the scoped collection. */
    }
  }
  return `${fallback.pathname}${fallback.search}`
}
