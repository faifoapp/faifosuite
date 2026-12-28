// The folio book, as the browser and the server both draw it.
import { folioBookControls, folioBookFooter, folioBookResults } from '../collections/folio-book.tsx'
import { islandListView } from './island-list-page.tsx'

export const folioBookView = islandListView('hospitality.folios', {
  controls: folioBookControls,
  results: folioBookResults,
  footer: folioBookFooter,
})
