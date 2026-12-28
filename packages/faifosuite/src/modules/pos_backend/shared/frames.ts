// The pages of the module between the click and the answer: their own views, without a row, a value or
// an action, since the server has not said yet what this viewer may see and do.
import type { Messages } from '@faifoapp/ketjs-view/i18n'
import type { ClientPageFrameOf } from '../../../ui/client-page.ts'
import { frameHref, frameLanguage, rowListFrame, rowListFrameBar } from '../../../ui/row-list-frame.ts'
import { collectionFrameWords } from '../../backend/collection-words.ts'
import { SESSIONS_PATH, posRecordBack, posScopedHref, type PosCollection } from '../navigation.ts'
import { posFrameWords } from './frame-words.ts'
import type { PosGuide } from './help.tsx'
import type { PosRecordIsland } from './islands.ts'
import type { PosListPageData } from './list-screen.tsx'
import { posListName, posListProps, type PosListView } from './list-view.ts'
import type { PosRecordPageData } from './record-screen.tsx'

const named = (module: string, words: Record<string, string>) =>
  Object.fromEntries(Object.entries(words).map(([key, value]) => [`${module}.${key}`, value]))

export const posPageWords: Messages = Object.fromEntries(
  (['vi', 'en'] as const).map((lang) => [
    lang,
    { ...named('backend', collectionFrameWords[lang]), ...named('pos_backend', posFrameWords[lang]) },
  ]),
)

/** Stands where a value of the record will. */
export const UNREAD = '…'

export const posListFrame = (view: PosListView): ClientPageFrameOf<PosListPageData> => ({
  words: posPageWords,
  data: (_, url, last) => {
    const title = _(`pos_backend.${view.words}.title`)
    return {
      title,
      guide: view.guide,
      lang: frameLanguage(_),
      list: rowListFrame(
        posListProps(_, view, {
          href: frameHref(url),
          scope: '',
          controls: { kind: 'bar', config: rowListFrameBar(_, posListName(view), title, url) },
        }),
        last?.list,
      ),
    }
  },
})

type RecordFrame = {
  island: PosRecordIsland
  guide: PosGuide
  /** Message key of the page's name: a record's own name comes with its data. */
  title: string
  wide?: boolean
}

const recordFrame = (
  { island, guide, title: key, wide }: RecordFrame,
  back: (url: URL) => string,
): ClientPageFrameOf<PosRecordPageData> => ({
  words: posPageWords,
  data: (_, url) => {
    const title = _(key)
    return {
      island,
      guide,
      lang: frameLanguage(_),
      props: {
        id: url.pathname.split('/').at(-1)!,
        title,
        loading: _('backend.relation.loading'),
        back: back(url),
        ...(wide ? { width: 'wide' } : {}),
      },
    }
  },
})

/** A record opened from a list of the module, or a page that adds one to it. */
export const posRecordFrame = (
  record: RecordFrame & { list: PosCollection },
): ClientPageFrameOf<PosRecordPageData> => recordFrame(record, (url) => posRecordBack(record.list, url))

/** The register belongs to a session, whose name comes with the page. */
export const registerFrame = recordFrame(
  { island: 'pos.register', guide: 'register', title: 'pos_backend.register.title' },
  (url) => posScopedHref(SESSIONS_PATH, url),
)
