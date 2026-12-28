import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { pendingPageRoute } from '../../ui/client/pending-page.tsx'
import { moduleFrameWords } from '../backend/frame-words.ts'
import { frameWords } from './frame-words.ts'
import { identitiesFrame } from './screens/identities/frame.ts'
import { IDENTITIES_PATH } from './screens/identities/paths.ts'
import { identitiesPageView } from './screens/identities/shell.tsx'
import { LINK_PATH } from './screens/link/paths.ts'
import { linkPageView } from './screens/link/shell.tsx'
import { providersFrame } from './screens/providers/frame.ts'
import { PROVIDERS_PATH } from './screens/providers/paths.ts'
import { providersPageView } from './screens/providers/shell.tsx'

export const oauthClientPages = clientPages(
  [
    clientPageRoute(PROVIDERS_PATH, providersPageView, { frame: providersFrame }),
    clientPageRoute(IDENTITIES_PATH, identitiesPageView, { frame: identitiesFrame }),
    pendingPageRoute(LINK_PATH, linkPageView, {
      title: (_) => _('oauth_backend.link.title'),
      words: moduleFrameWords('oauth_backend', frameWords),
    }),
  ],
  'data-oauth-pages-ready',
)
