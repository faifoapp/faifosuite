import type { Translator } from '@faifoapp/ketjs'

// The titles the client draws at the click, before any answer brings the module's messages.
// `index.ts` spreads them into its messages.
export const pageTitles = {
  vi: { title: 'Dữ liệu địa chỉ', 'country.VN': 'Việt Nam' },
  en: { title: 'Address data', 'country.VN': 'Vietnam' },
} as const

/** The message that names a country, or null for one the module only knows by its code. */
export const countryTitle = (countryCode: string): string | null =>
  `country.${countryCode}` in pageTitles.vi ? `address_backend.country.${countryCode}` : null

/** The country's name in the reader's language, or its code. */
export const countryName = (_: Translator, countryCode: string): string => {
  const title = countryTitle(countryCode)
  return title ? _(title) : countryCode
}
