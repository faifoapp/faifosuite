import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { activitiesFrame } from './screens/mine/frame.ts'
import { ACTIVITIES_PATH } from './screens/mine/paths.ts'
import { activitiesPageView } from './screens/mine/shell.ts'

export const activityClientPages = clientPages(
  [clientPageRoute(ACTIVITIES_PATH, activitiesPageView, { frame: activitiesFrame })],
  'data-activity-pages-ready',
)
