import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { singleScopeFields } from '../../../../ui/scope.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import type { RosterPageData } from './shell.tsx'
import { mondayOf } from './week.ts'

/** The roster while the client waits for it: the asked branch and week, and a panel that says it loads. */
export const rosterFrame: ClientPageFrameOf<RosterPageData> = {
  words: moduleFrameWords('hr_backend', frameWords),
  data: (_, url, last) => {
    // The branches come with the page, so only one this window has shown can be named here.
    const branches = last?.picker.branches ?? []
    const asked = url.searchParams.get('branchId') ?? ''
    return {
      picker: {
        branches,
        branchId: branches.some((branch) => branch.value === asked) ? asked : '',
        // Without a week the server picks the current one of the company.
        weekStart: mondayOf(url.searchParams.get('week') ?? '') ?? '',
        scope: singleScopeFields(url),
      },
      panel: {
        id: '',
        title: _('hr_backend.roster.title'),
        loadingLabel: _('hr_backend.roster.loading'),
      },
    }
  },
}
