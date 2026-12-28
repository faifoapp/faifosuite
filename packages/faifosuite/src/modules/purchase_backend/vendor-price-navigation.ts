import { copyScope, SCOPE_KEYS } from '../../ui/scope.ts'

export const vendorPriceCollection = '/admin/purchase/vendor-pricelists'

const origin = 'http://ket.local'

export const vendorPricePath = (id: string) => `${vendorPriceCollection}/${encodeURIComponent(id)}`

export const vendorPriceHref = (source: URL, path: string, back?: string) => {
  const target = copyScope(source, new URL(path, origin))
  if (back) target.searchParams.set('returnTo', back)
  return `${target.pathname}${target.search}`
}

export const vendorPriceBack = (url: URL) => {
  const raw = url.searchParams.get('returnTo')
  if (raw) {
    try {
      const candidate = new URL(raw, origin)
      if (candidate.origin === origin && candidate.pathname === vendorPriceCollection) {
        for (const key of SCOPE_KEYS) candidate.searchParams.delete(key)
        copyScope(url, candidate)
        for (const key of ['record', 'tab', 'dialog', 'dialogId']) candidate.searchParams.delete(key)
        return `${candidate.pathname}${candidate.search}${candidate.hash}`
      }
    } catch {
      // An invalid return URL falls back to the scoped collection.
    }
  }
  return vendorPriceHref(url, vendorPriceCollection)
}
