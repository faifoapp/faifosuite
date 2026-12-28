import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { workListFrame } from '../../../mail_backend/screens/shared/work-list-shape.ts'
import { frameWords } from '../../frame-words.ts'
import type { CollectionPageData } from '../../../user_backend/screens/collection-page.tsx'
import { activityList } from './list.ts'

/** The activities list while the client waits for it: headings and filters, no row and no action. */
export const activitiesFrame: ClientPageFrameOf<CollectionPageData> = {
  words: moduleFrameWords('activity_backend', frameWords),
  data: (_, url, last) => ({
    list: workListFrame(activityList, _, url, last?.list),
    createHref: null,
  }),
}
