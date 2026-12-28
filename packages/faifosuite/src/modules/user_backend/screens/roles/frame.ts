import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import type { CollectionPageData } from '../collection-page.tsx'
import { roleListProps, ROLE_BAR } from './list.ts'

/** The roles page while the client waits for it: no permission is known, so it offers no action. */
export const rolesFrame: ClientPageFrameOf<CollectionPageData> = {
  words: moduleFrameWords('user_backend', frameWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      roleListProps(_, {
        href: frameHref(url),
        read: '',
        bar: rowListFrameBar(_, ROLE_BAR, _('user_backend.search.roles'), url),
      }),
      last?.list,
    ),
    createHref: null,
  }),
}
