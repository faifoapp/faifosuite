import type { Translator } from '@faifoapp/ketjs'
import type { Messages } from '@faifoapp/ketjs-view/i18n'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { collectionFrameWords } from '../../../backend/collection-words.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { listWords } from './list-words.ts'

const named = (module: string, words: Record<string, string>) =>
  Object.fromEntries(Object.entries(words).map(([key, value]) => [`${module}.${key}`, value]))

const words: Messages = Object.fromEntries(
  (['vi', 'en'] as const).map((lang) => [
    lang,
    { ...named('backend', collectionFrameWords[lang]), ...named('manufacturing_backend', listWords[lang]) },
  ]),
)

/** What a list's frame gives its view: the list, and no way to create before the server allows it. */
type ListFrame = { list: RowListProps; createHref: null; workspace: string }

/** A Manufacturing list while the client waits for it: its title, search and headings, with no rows. */
export const listFrame = (
  title: string,
  name: string,
  props: (_: Translator, initial: RowListAnswer, scope: string) => RowListProps,
): {
  words: Messages
  data: (_: Translator, url: URL, last?: { list: RowListProps | null }) => ListFrame
} => ({
  words,
  data: (_, url, last) => {
    // The props read only the address and the search bar; the frame then drops the answer itself.
    const waiting = {
      href: frameHref(url),
      search: rowListFrameBar(_, name, _(title), url),
    } as RowListAnswer
    return {
      list: rowListFrame(props(_, waiting, ''), last?.list ?? undefined),
      createHref: null,
      workspace: '',
    }
  },
})
