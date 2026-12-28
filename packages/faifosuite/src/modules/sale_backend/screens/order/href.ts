import type { AnyRow } from '../../../backend/screen.ts'
import { saleScopeQuery } from '../../record/routes.ts'

export const quotationListQuery = (url: URL): string => {
  const query = new URLSearchParams(url.searchParams)
  query.delete('invalid')
  const value = query.toString()
  return value ? `?${value}` : ''
}
export const quotationListPath = (url: URL): string => `/admin/sales/quotations${quotationListQuery(url)}`
export const quotationCreatePath = (url: URL): string =>
  `/admin/sales/quotations/new${quotationListQuery(url)}`
export const orderPath = (order: AnyRow, url: URL) =>
  `${['draft', 'sent', 'cancel'].includes(String(order.state)) ? '/admin/sales/quotations' : '/admin/sales/orders'}/${encodeURIComponent(String(order.id))}${saleScopeQuery(url)}`
/** An order's page, opened from a list that its Back returns to. */
export const orderPageHref = (url: URL, order: AnyRow | null): string => {
  const target = new URL(
    order ? orderPath(order, url) : `/admin/sales/quotations/new${saleScopeQuery(url)}`,
    url,
  )
  target.searchParams.set('returnTo', `${url.pathname}${url.search}`)
  return `${target.pathname}${target.search}`
}
