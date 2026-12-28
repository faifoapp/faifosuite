import type { ClientPageFrameOf } from '../../../ui/client-page.ts'
import type { RecordPageIslandProps } from '../../../ui/record-islands.tsx'
import { expenseFrameWords } from './frame-words.ts'
import { LIST_PATH } from './list/shared.ts'

/** A record page on its way: its kind and its width. What it holds comes with the page. */
const recordFrame = (title: string): ClientPageFrameOf<RecordPageIslandProps> => ({
  words: expenseFrameWords,
  data: (_, url) => ({
    id: url.pathname.split('/').at(-1)!,
    title: _(title),
    loading: _('backend.relation.loading'),
    width: 'wide',
    // A record with a way back is drawn as the page draws it, so its title stays where it is.
    back: LIST_PATH,
  }),
})

export const expenseRecordFrame = recordFrame('expense.title')
export const expenseSettingsFrame = recordFrame('expense.settings')
