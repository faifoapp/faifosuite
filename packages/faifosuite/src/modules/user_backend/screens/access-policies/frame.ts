import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import type { CollectionPageData } from '../collection-page.tsx'
import { accessPolicyListProps, POLICY_BAR } from './list.ts'

/** The access rules page while the client waits for it: no permission is known, so it offers no action. */
export const accessPoliciesFrame: ClientPageFrameOf<CollectionPageData> = {
  words: moduleFrameWords('user_backend', frameWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      accessPolicyListProps(_, {
        href: frameHref(url),
        read: '',
        bar: rowListFrameBar(_, POLICY_BAR, _('user_backend.search.policies'), url),
        createHref: null,
      }),
      last?.list,
    ),
    createHref: null,
  }),
}
