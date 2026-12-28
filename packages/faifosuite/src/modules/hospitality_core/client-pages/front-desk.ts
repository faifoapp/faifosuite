import { reservationBookView, stayBookView } from '../screens/book-views.ts'
import { frontDeskView } from '../screens/front-desk.tsx'
import { recordIslandView } from '../screens/record-island-page.tsx'
import { stayDetailView } from '../screens/stay-detail.tsx'
import { roomPlanView } from '../screens/tape-chart.tsx'
import { collection, list, named, page, record } from './kit.ts'

/** The desk, the room plan, reservations, new bookings, stays and stay notices. */
export const frontDeskPages = [
  page('/admin/hospitality/front-desk', frontDeskView, {
    title: named('screen.frontDesk.title'),
    shape: 'board',
  }),
  page('/admin/hospitality/tape-chart', roomPlanView, {
    title: named('screen.tapeChart.title'),
    shape: 'board',
  }),
  page(
    '/admin/hospitality/reservations',
    reservationBookView,
    list('screen.reservations.title', 'hospitality.reservations', true),
  ),
  page(
    '/admin/hospitality/reservations/new',
    recordIslandView,
    record(
      (url) =>
        named(url.searchParams.get('walkIn') === '1' ? 'deskBooking.walkInTitle' : 'deskBooking.title'),
      'hospitality.desk-booking-page',
    ),
  ),
  page(
    '/admin/hospitality/reservations/{id}',
    recordIslandView,
    record(named('screen.reservations.title'), 'hospitality.reservation-page'),
  ),
  page('/admin/hospitality/stays', stayBookView, list('screen.stays.title', 'hospitality.stays', true)),
  page('/admin/hospitality/stays/{id}', stayDetailView, record(named('screen.stays.title'))),
  collection('/admin/hospitality/stay-notices', 'screen.stayNotices.title'),
]
