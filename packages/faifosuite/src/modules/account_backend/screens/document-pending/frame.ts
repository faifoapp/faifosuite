import type { Messages } from '@faifoapp/ketjs-view/i18n'
import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import type { MoveRouteFamily } from '../move/return.ts'
import type { PendingDocument } from './view.tsx'
import { documentPageWords } from './words.ts'

const wordsIn = (lang: 'vi' | 'en') =>
  Object.fromEntries(
    Object.entries(documentPageWords[lang]).map(([key, value]) => [`account_backend.${key}`, value]),
  )
const words: Messages = { vi: wordsIn('vi'), en: wordsIn('en') }

/** A new-document form on its way: its own title and sections, without fields or commands. */
export const documentFormFrame = (
  scope: string,
  title: string,
  sections: string[],
): ClientPageFrameOf<PendingDocument> => ({
  words,
  data: (_) => ({
    pending: {
      kind: 'form',
      scope,
      title: _(`account_backend.${title}`),
      sections: sections.map((section) => _(`account_backend.form.section.${section}`)),
    },
  }),
})

/** A document on its way, titled by its kind: its number and what may be done with it come with the page. */
export const moveFrame = (family: MoveRouteFamily): ClientPageFrameOf<PendingDocument> => ({
  words,
  data: (_) => ({
    pending: {
      kind: 'record',
      scope: 'account-document-record-page',
      title: _(`account_backend.move.pending.${family}`),
      sections: [],
    },
  }),
})
