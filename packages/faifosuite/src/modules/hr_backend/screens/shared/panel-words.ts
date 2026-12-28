export { tableLabels } from '../../../../ui/table-labels.ts'

/** The language of the page a panel is mounted in. */
export const pageLanguage = (): 'vi' | 'en' =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
