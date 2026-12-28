import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { singleScopeFields } from '../../../../ui/scope.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import { isMonth } from './paths.ts'
import type { PeriodPageData } from './shell.tsx'

/** The monthly sheet while the client waits for it: the asked month, and a panel that says it loads. */
export const periodFrame: ClientPageFrameOf<PeriodPageData> = {
  words: moduleFrameWords('attendance_backend', frameWords),
  data: (_, url) => {
    const month = url.searchParams.get('month') ?? ''
    return {
      // Without a month the server picks the current one of the attendance policy.
      month: isMonth(month) ? month : '',
      error: null,
      scope: singleScopeFields(url),
      panel: {
        id: '',
        title: _('attendance_backend.admin.title'),
        loadingLabel: _('attendance_backend.period.loading'),
      },
    }
  },
}
