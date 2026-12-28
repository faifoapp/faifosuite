import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { pendingPageRoute } from '../../ui/client/pending-page.tsx'
import { moduleFrameWords } from '../backend/frame-words.ts'
import { frameWords } from './frame-words.ts'
import { CREDENTIALS_PATH } from './screens/credentials/paths.ts'
import { credentialsPageView } from './screens/credentials/shell.tsx'
import { myWorkFrame } from './screens/my-work/frame.ts'
import { MY_WORK_PATH } from './screens/my-work/paths.ts'
import { myWorkPageView } from './screens/my-work/shell.tsx'
import { periodFrame } from './screens/period/frame.ts'
import { PERIOD_PATH } from './screens/period/paths.ts'
import { periodPageView } from './screens/period/shell.tsx'

export const attendanceClientPages = clientPages(
  [
    clientPageRoute(PERIOD_PATH, periodPageView, { frame: periodFrame }),
    pendingPageRoute(CREDENTIALS_PATH, credentialsPageView, {
      title: (_) => _('attendance_backend.credentials.title'),
      words: moduleFrameWords('attendance_backend', frameWords),
    }),
    clientPageRoute(MY_WORK_PATH, myWorkPageView, { frame: myWorkFrame }),
  ],
  'data-attendance-pages-ready',
)
