import type { Messages } from '@faifoapp/ketjs-view/i18n'
import { collectionFrameWords } from './collection-words.ts'

type Words = Record<'vi' | 'en', Record<string, string>>

const named = (module: string, words: Record<string, string>) =>
  Object.fromEntries(Object.entries(words).map(([key, value]) => [`${module}.${key}`, value]))

/** A module's own frame words with the shared list words, under the names the composed deployment gives them. */
export const moduleFrameWords = (module: string, words: Words): Messages =>
  Object.fromEntries(
    (['vi', 'en'] as const).map((lang) => [
      lang,
      { ...named('backend', collectionFrameWords[lang]), ...named(module, words[lang]) },
    ]),
  )
