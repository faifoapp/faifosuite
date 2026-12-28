import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { workListFrame } from '../shared/work-list-shape.ts'
import { frameWords } from '../../frame-words.ts'
import type { InboxPageData } from './types.ts'
import { inboxList } from './list.ts'

/** The inbox while the client waits for it: headings and filters, no row and no action. */
export const inboxFrame: ClientPageFrameOf<InboxPageData> = {
  words: moduleFrameWords('mail_backend', frameWords),
  data: (_, url, last) => ({
    list: workListFrame(inboxList, _, url, last?.list),
    markAll: null,
  }),
}
