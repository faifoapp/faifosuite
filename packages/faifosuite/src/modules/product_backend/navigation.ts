import { recordModalClosedHref } from '../../ui/record-islands.tsx'
import { copyScope } from '../../ui/scope.ts'
const collections = new Set(['/admin/product/templates', '/admin/product/variants', '/admin/product/search'])
/** Only local Product collections may be the return destination of a product page. */
export function productBackHref(url: URL): string {
  const raw = url.searchParams.get('returnTo')
  if (raw)
    try {
      const target = new URL(raw, 'http://ket.local')
      if (target.origin === 'http://ket.local' && collections.has(target.pathname)) {
        target.searchParams.delete('returnTo')
        return recordModalClosedHref(target) + target.hash
      }
    } catch {
      /* A malformed return target falls back to the scoped collection. */
    }
  const target = collections.has(url.pathname)
    ? new URL(url)
    : copyScope(url, new URL('/admin/product/templates', url))
  target.searchParams.delete('returnTo')
  return recordModalClosedHref(target) + target.hash
}
/** The message naming the list a product page goes back to. */
export const productBackTitle = (back: string): string =>
  back.startsWith('/admin/product/variants')
    ? 'product_backend.variantList.title'
    : back.startsWith('/admin/product/search')
      ? 'product_backend.search.title'
      : 'product_backend.menu.templates'
/** Legacy modal bookmarks and native create links address the same real record. */
export function productRecordHref(url: URL, id: string, tab?: string | null): string {
  const target = copyScope(url, new URL(`/admin/product/templates/${encodeURIComponent(id)}`, url))
  if (tab) target.searchParams.set('tab', tab)
  target.searchParams.set('returnTo', productBackHref(url))
  return target.pathname + target.search
}
