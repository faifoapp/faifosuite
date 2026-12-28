import type { Messages } from '@faifoapp/ketjs-view/i18n'
import { collectionFrameWords } from '../../../backend/collection-words.ts'
import { listHeadingWords } from './heading-words.ts'

type Words = Record<'vi' | 'en', Record<string, string>>

const named = (module: string, words: Record<string, string>) =>
  Object.fromEntries(Object.entries(words).map(([key, value]) => [`${module}.${key}`, value]))

/** What a Sales list shows before its page answers, under the names the composed deployment gives them. */
export const pageFrameWords = (screen: Words): Messages =>
  Object.fromEntries(
    (['vi', 'en'] as const).map((lang) => [
      lang,
      {
        ...named('backend', collectionFrameWords[lang]),
        ...named('sale_backend', { ...listHeadingWords[lang], ...screen[lang] }),
      },
    ]),
  )
