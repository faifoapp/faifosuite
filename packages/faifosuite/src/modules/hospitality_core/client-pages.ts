import { clientPages } from '../../ui/client/client-pages.ts'
import { contentPages } from './client-pages/content.ts'
import { folioPages } from './client-pages/folio.ts'
import { frontDeskPages } from './client-pages/front-desk.ts'
import { housekeepingPages } from './client-pages/housekeeping.ts'
import { propertyPages } from './client-pages/property.ts'

/** The hotel pages the client opens, each with the view its server route renders. The first match wins. */
export const hospitalityClientPages = clientPages(
  [...frontDeskPages, ...housekeepingPages, ...propertyPages, ...contentPages, ...folioPages],
  'data-hospitality-client-pages-ready',
)
