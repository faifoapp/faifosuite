import { copyScope, SCOPE_KEYS } from '../../../../ui/scope.ts'

export const RECONCILIATION_PATH = '/admin/sales/payment-reconciliation'

export function queuePath(url: URL, options: { subpath?: string; offset?: number } = {}) {
  const query = new URLSearchParams(url.search)
  for (const key of [...query.keys()])
    if (![...SCOPE_KEYS, 'method', 'from', 'to', 'offset'].includes(key)) query.delete(key)
  if (options.offset !== undefined) {
    query.delete('offset')
    if (options.offset) query.set('offset', String(options.offset))
  }
  return RECONCILIATION_PATH + (options.subpath ?? '') + (query.size ? '?' + query : '')
}

export function orderLink(url: URL, id: string) {
  const target = new URL(`/admin/sales/orders/${encodeURIComponent(id)}?tab=payments`, url)
  copyScope(url, target)
  return `${target.pathname}${target.search}`
}
