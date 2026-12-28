import { clientPages } from '../../ui/client/client-pages.ts'
import { pendingPageRoute } from '../../ui/client/pending-page.tsx'
import { shellFrameWords } from './collection-words.ts'
import { moduleFrameWords } from './frame-words.ts'
import { pendingFlowPage } from './screens/pending-flow-page.tsx'
import { searchPageView } from './screens/search/shell.tsx'
import { settingsPageView } from './screens/settings/shell.tsx'

export { shellTools } from './shell-tools.ts'

const words = moduleFrameWords('backend', shellFrameWords)
export const backendClientPages = clientPages(
  [
    pendingPageRoute('/admin/settings', settingsPageView, {
      title: (_) => _('backend.settings.title'),
      words,
      page: pendingFlowPage,
    }),
    pendingPageRoute('/admin/search', searchPageView, {
      title: (_) => _('backend.globalSearch.label'),
      words,
      page: pendingFlowPage,
    }),
  ],
  'data-backend-pages-ready',
)
