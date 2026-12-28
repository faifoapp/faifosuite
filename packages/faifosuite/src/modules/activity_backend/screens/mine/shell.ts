import { collectionPageView, collectionScreen } from '../../../user_backend/screens/collection-page.tsx'
import { activityGuide } from './help-content.ts'

/** My activities, on the server and in a warm shell alike. They are scheduled from a record. */
export const activitiesPageView = collectionPageView(
  collectionScreen({
    title: 'activity_backend.title',
    help: { id: 'activity-mine-help', guide: activityGuide },
  }),
)
