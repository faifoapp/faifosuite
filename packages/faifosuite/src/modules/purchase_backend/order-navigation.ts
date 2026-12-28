import { copyScope, inScope } from '../../ui/scope.ts'

export type PurchaseOrderList = 'rfqs' | 'orders'
/** On the document once the client can open a Purchase page; rows are links from then on. */
export const PURCHASE_PAGES_READY = 'data-purchase-client-pages-ready'

const ORIGIN = 'http://ket.local'
/** A list's address, written in full so the route check reads it. */
export const purchaseListPath = (list: PurchaseOrderList) =>
  list === 'rfqs' ? '/admin/purchase/rfqs' : '/admin/purchase/orders'

/** The list that holds a document in `state`; cancelled ones are found among the orders. */
export const purchaseOrderList = (state: unknown): PurchaseOrderList =>
  ['purchase', 'done', 'cancel'].includes(String(state)) ? 'orders' : 'rfqs'

export const purchaseOrderPath = (list: PurchaseOrderList, id: string): string =>
  `${purchaseListPath(list)}/${encodeURIComponent(id)}`

export const purchaseOrderBack = (url: URL, list: PurchaseOrderList): string => {
  const raw = url.searchParams.get('returnTo')
  if (raw) {
    try {
      const candidate = new URL(raw, ORIGIN)
      if (
        candidate.origin === ORIGIN &&
        ['/admin/purchase', purchaseListPath('rfqs'), purchaseListPath('orders')].includes(candidate.pathname)
      )
        return `${candidate.pathname}${candidate.search}${candidate.hash}`
    } catch {
      // Malformed legacy return URLs use the document's collection.
    }
  }
  return inScope(url, purchaseListPath(list))
}

export const purchaseOrderHref = (
  source: URL,
  list: PurchaseOrderList,
  id: string,
  back?: string,
): string => {
  const destination = copyScope(source, new URL(purchaseOrderPath(list, id), ORIGIN))
  if (back) destination.searchParams.set('returnTo', back)
  return `${destination.pathname}${destination.search}`
}

/** A new request that returns to the page it was started from. */
export const createRfqHref = (url: URL) =>
  purchaseOrderHref(url, 'rfqs', 'new', `${url.pathname}${url.search}`)

/** The lists a Purchase page goes back to; a row opened in the browser has no server words to read. */
export const PURCHASE_LISTS: Record<string, { vi: string; en: string }> = {
  '/admin/purchase': { vi: 'Tổng quan mua hàng', en: 'Purchase Overview' },
  '/admin/purchase/rfqs': { vi: 'Yêu cầu báo giá', en: 'Requests for Quotation' },
  '/admin/purchase/orders': { vi: 'Đơn mua hàng', en: 'Purchase Orders' },
  '/admin/purchase/vendor-pricelists': { vi: 'Bảng giá nhà cung cấp', en: 'Vendor Pricelists' },
}

/** The way back named after the list it opens, then the record itself. */
export const purchaseTrail = (back: string, title: string, lang: 'vi' | 'en') => [
  { href: back, label: PURCHASE_LISTS[new URL(back, ORIGIN).pathname]?.[lang] ?? title },
  { label: title },
]
