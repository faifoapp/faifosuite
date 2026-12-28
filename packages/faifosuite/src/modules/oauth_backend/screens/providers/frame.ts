import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import type { CollectionPageData } from '../../../user_backend/screens/collection-page.tsx'
import { frameWords } from '../../frame-words.ts'
import { PROVIDER_BAR, providerListProps } from './list.ts'

/** The sign-in providers page while the client waits for it: no permission is known, so it offers no action. */
export const providersFrame: ClientPageFrameOf<CollectionPageData> = {
  words: moduleFrameWords('oauth_backend', frameWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      providerListProps(_, {
        href: frameHref(url),
        read: '',
        controls: {
          kind: 'bar',
          config: rowListFrameBar(_, PROVIDER_BAR, _('oauth_backend.search.providers'), url),
        },
        createHref: null,
      }),
      last?.list,
    ),
    createHref: null,
  }),
}
