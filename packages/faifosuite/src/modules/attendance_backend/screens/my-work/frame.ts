import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import { MY_WORK_ID } from './paths.ts'
import type { MyWorkPageData } from './shell.tsx'

/** The employee's own page while the client waits for it: its title, and a panel that says it loads. */
export const myWorkFrame: ClientPageFrameOf<MyWorkPageData> = {
  words: moduleFrameWords('attendance_backend', frameWords),
  data: (_) => ({
    result: null,
    panel: {
      id: MY_WORK_ID,
      title: _('attendance_backend.my.title'),
      loadingLabel: _('attendance_backend.my.loading'),
    },
  }),
}
