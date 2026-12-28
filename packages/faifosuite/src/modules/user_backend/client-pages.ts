import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { pendingPageRoute } from '../../ui/client/pending-page.tsx'
import { moduleFrameWords } from '../backend/frame-words.ts'
import { frameWords } from './frame-words.ts'
import { accessPoliciesFrame } from './screens/access-policies/frame.ts'
import { POLICIES_PATH } from './screens/access-policies/paths.ts'
import { accessPoliciesPageView } from './screens/access-policies/shell.tsx'
import { PROFILE_PATH } from './screens/profile/paths.ts'
import { profilePageView } from './screens/profile/shell.tsx'
import { rolesFrame } from './screens/roles/frame.ts'
import { ROLES_PATH } from './screens/roles/paths.ts'
import { rolesPageView } from './screens/roles/shell.tsx'

export const userClientPages = clientPages(
  [
    clientPageRoute(ROLES_PATH, rolesPageView, { frame: rolesFrame }),
    clientPageRoute(POLICIES_PATH, accessPoliciesPageView, { frame: accessPoliciesFrame }),
    pendingPageRoute(PROFILE_PATH, profilePageView, {
      title: (_) => _('user_backend.profile.title'),
      words: moduleFrameWords('user_backend', frameWords),
    }),
  ],
  'data-user-pages-ready',
)
