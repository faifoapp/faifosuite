import { seeOther } from '../../backend/forms.ts'
import { hospitalityScopedHref } from './scoped-href.ts'
import { renderReservationBook } from './reservation-book-page.tsx'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'

export const hospitalityRequestReservations: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (url.searchParams.get('create') === '1') {
      const target = new URL(hospitalityScopedHref(url, '/admin/hospitality/reservations/new'), url)
      if (url.searchParams.get('property'))
        target.searchParams.set('propertyId', url.searchParams.get('property')!)
      return seeOther(target.pathname + target.search)
    }
    return renderReservationBook(ctx, url, req)
  }
