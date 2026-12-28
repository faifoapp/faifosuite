import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { workListFrame } from '../../../mail_backend/screens/shared/work-list-shape.ts'
import { frameWords } from '../../frame-words.ts'
import type { CollectionPageData } from '../../../user_backend/screens/collection-page.tsx'
import { outboxList } from './list.ts'

/** The outbox while the client waits for it: headings and filters, no row and no action. */
export const outboxFrame: ClientPageFrameOf<CollectionPageData> = {
  words: moduleFrameWords('mail_transport_backend', frameWords),
  data: (_, url, last) => ({
    list: workListFrame(outboxList, _, url, last?.list),
    createHref: null,
  }),
}
