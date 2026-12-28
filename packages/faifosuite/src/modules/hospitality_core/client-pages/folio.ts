import { folioBookView } from '../screens/folio-book-view.ts'
import { nightAuditView } from '../screens/night-audit/page.tsx'
import { recordIslandView } from '../screens/record-island-page.tsx'
import { list, named, page, record } from './kit.ts'

/** The folios of the hotel's guests, and the audit that closes a hotel day. */
export const folioPages = [
  page('/admin/hospitality/folios', folioBookView, list('screen.folios.title', 'hospitality.folios', true)),
  page(
    '/admin/hospitality/folios/{id}',
    recordIslandView,
    record(named('screen.folios.title'), 'hospitality.folio-page'),
  ),
  page('/admin/hospitality/night-audit', nightAuditView, {
    title: named('screen.nightAudit.title'),
    shape: 'board',
  }),
]
