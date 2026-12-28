import { clientPageDownload, clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { downloads } from './client-downloads.ts'
import { salesPageView } from './sales/shared/page.tsx'

/** The CRM sales pages the client opens, each with the view its server route renders. */
export const crmClientPages = clientPages(
  [
    clientPageRoute('/admin/crm/pipeline', salesPageView),
    clientPageRoute('/admin/crm/cases', salesPageView),
    clientPageRoute('/admin/crm/cases/new', salesPageView),
    ...downloads.map(clientPageDownload),
    clientPageRoute('/admin/crm/cases/{id}', salesPageView),
    clientPageRoute('/admin/crm/activities', salesPageView),
    clientPageRoute('/admin/crm/configuration', salesPageView),
    // An older address that leads to the dialog on the configuration page.
    clientPageRoute('/admin/crm/configuration/teams/{id}', salesPageView, {
      except: ['/admin/crm/configuration/teams/new'],
    }),
  ],
  'data-crm-client-pages-ready',
)
