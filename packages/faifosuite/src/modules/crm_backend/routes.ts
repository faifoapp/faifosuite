import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry } from '@faifoapp/ketjs'
import { seeOther } from '../backend/forms.ts'
import { inLocale } from '../backend/screen.ts'
import { adminSalesRoutes } from './sales/routes.mjs'

// The sales screens (pipeline, records, the record page, activities, configuration and teams) are the islands
// of `sales-routes.ts`; imports, tags and the leaderboard are in `import-routes.ts`. What stays here: the
// CRM's entry address and the old address of a new team.

export const routes: Record<string, RouteEntry> = {
  '/admin/crm': () => async (url, req) =>
    req.method === 'GET' ? seeOther(inLocale(url, '/admin/crm/pipeline')) : text('GET', { status: 405 }),

  // A new team is made from the configuration's teams, in its dialog.
  '/admin/crm/configuration/teams/new': (): Route => async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const lang = url.searchParams.get('lang')
    return seeOther(
      adminSalesRoutes.href(
        new URLSearchParams({
          screen: 'crm-settings',
          dialog: 'config',
          group: 'teams',
          ...(lang ? { lang } : {}),
        }),
      ),
    )
  },
}
