import type { Translator } from '@faifoapp/ketjs'

/** The HR lists' search-bar functions (`../../search-functions.ts`). */
export const hrSearchFunctions = {
  apply: 'hr_backend.applySearchFilter',
  saveFavorite: 'hr_backend.saveSearchFavorite',
  deleteFavorite: 'hr_backend.deleteSearchFavorite',
  setDefaultFavorite: 'hr_backend.setDefaultSearchFavorite',
}

/** A leave state, or an archived employee, in the reader's language. */
export const hrGroupLabel =
  (_: Translator) =>
  (key: string, value: unknown): string => {
    const raw = value == null ? '' : String(value)
    if (key === 'active') return _(`hr_backend.state.${raw === 'false' ? 'archived' : 'active'}`)
    if (!raw) return _('backend.chrome.groupEmpty')
    const message = `hr_backend.state.${raw}`
    return key === 'state' && _.resolves(message) ? _(message) : raw
  }
