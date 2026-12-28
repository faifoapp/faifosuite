import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import { IDENTITY_BAR, identityListProps } from './list.ts'
import { IDENTITIES_PIN } from './paths.ts'
import type { IdentitiesPageData } from './shell.tsx'

/** The outside identities page while the client waits for it: no permission is known, so it offers no action. */
export const identitiesFrame: ClientPageFrameOf<IdentitiesPageData> = {
  words: moduleFrameWords('oauth_backend', frameWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      identityListProps(_, {
        href: frameHref(url),
        read: '',
        controls: {
          kind: 'bar',
          config: rowListFrameBar(_, IDENTITY_BAR, _('oauth_backend.search.identities'), url),
        },
        createHref: null,
      }),
      last?.list,
    ),
    createHref: null,
    // The provider's or person's name comes with the page; the line keeps its place under the title.
    narrowed: IDENTITIES_PIN.some((key) => url.searchParams.get(key))
      ? { label: '…', clearHref: url.pathname }
      : null,
  }),
}
