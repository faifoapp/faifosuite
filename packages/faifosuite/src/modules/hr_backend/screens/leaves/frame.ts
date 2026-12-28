import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import { LEAVE_BAR, leaveListProps } from './list.ts'
import type { LeavesPageData } from './shell.tsx'

/** The leave approvals page while the client waits for it: no permission is known, so it offers no action. */
export const leavesFrame: ClientPageFrameOf<LeavesPageData> = {
  words: moduleFrameWords('hr_backend', frameWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      leaveListProps(_, {
        href: frameHref(url),
        read: '',
        controls: { kind: 'bar', config: rowListFrameBar(_, LEAVE_BAR, _('hr_backend.search.leaves'), url) },
      }),
      last?.list,
    ),
  }),
}
