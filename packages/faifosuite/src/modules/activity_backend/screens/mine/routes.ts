import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { workListProps } from '../../../mail_backend/screens/shared/work-list.ts'
import { crossSite } from '../../../user_backend/request.ts'
import type { CollectionPageData } from '../../../user_backend/screens/collection-page.tsx'
import { ACTIVITIES_PATH, ACTIVITIES_READ_PATH, activityContextPath } from './paths.ts'
import { activityList } from './list.ts'
import { activityContext, readActivities } from './read.ts'
import { activitiesPageView } from './shell.ts'

const activitiesPage =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (req.method === 'POST') {
      // The list's own address still takes the forms it took before its dialogs.
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      const id = form.id ?? ''
      if (form.action === 'complete')
        await ctx.call('activity.complete', { id, feedback: form.feedback ?? '' }, url, req)
      else if (form.action === 'reschedule')
        await ctx.call('activity.reschedule', { id, dueDate: form.dueDate ?? '' }, url, req)
      else if (form.action === 'cancel') await ctx.call('activity.cancel', { id }, url, req)
      else return text('unknown activity action', { status: 400 })
      return seeOther(`${url.pathname}${url.search}`)
    }
    if (!(await ctx.allows(activityList.fn, url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'activity_backend.title',
      active: ACTIVITIES_PATH,
      view: activitiesPageView,
      words: ['activity_backend.'],
      prepare: async (_, client): Promise<CollectionPageData> => ({
        list: await workListProps(activityList, ctx, url, req, _, client),
        createHref: null,
      }),
    })
  }

export const activityRoutes: Record<string, RouteEntry> = {
  [ACTIVITIES_PATH]: activitiesPage,
  [ACTIVITIES_READ_PATH]: rowListReadRoute(readActivities),
  [activityContextPath('{id}')]: activityContext,
}
