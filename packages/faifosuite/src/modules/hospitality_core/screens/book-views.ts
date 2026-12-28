// The pages of the reservation and stay books, as the browser and the server both draw them.
import {
  reservationBookControls,
  reservationBookFooter,
  reservationBookResults,
} from '../collections/reservation-book.tsx'
import { stayBookControls, stayBookFooter, stayBookResults } from '../collections/stay-book.tsx'
import { islandListView } from './island-list-page.tsx'

export const reservationBookView = islandListView('hospitality.reservations', {
  controls: reservationBookControls,
  results: reservationBookResults,
  footer: reservationBookFooter,
})

export const stayBookView = islandListView('hospitality.stays', {
  controls: stayBookControls,
  results: stayBookResults,
  footer: stayBookFooter,
})
