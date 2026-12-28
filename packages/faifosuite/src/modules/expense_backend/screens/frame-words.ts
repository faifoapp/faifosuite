import type { Messages } from '@faifoapp/ketjs-view/i18n'
import { collectionFrameWords } from '../../backend/collection-words.ts'
import { listWords } from '../../expense/list-words.ts'

const wordsIn = (lang: 'vi' | 'en'): Record<string, string> => ({
  ...Object.fromEntries(
    Object.entries(collectionFrameWords[lang]).map(([key, value]) => [`backend.${key}`, value]),
  ),
  ...Object.fromEntries(
    Object.entries(listWords).map(([key, pair]) => [`expense.${key}`, pair[lang === 'vi' ? 0 : 1]]),
  ),
})

/** What the module's pages say before they answer. */
export const expenseFrameWords: Messages = { vi: wordsIn('vi'), en: wordsIn('en') }
