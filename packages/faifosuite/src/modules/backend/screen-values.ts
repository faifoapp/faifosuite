import type { Translator } from '@faifoapp/ketjs'

/**
 * The `?lang=` a screen has to carry into every link it builds.
 *
 * A screen is a pure function of its data, so it cannot read the request; it is
 * handed this instead. Empty when the reader never asked for a language, which is
 * the common case and leaves the URLs clean.
 */
export const localeQuery = (url: URL): string => {
  const lang = url.searchParams.get('lang')
  return lang ? `?lang=${encodeURIComponent(lang)}` : ''
}

/**
 * A path plus that query, whether or not the path already had one.
 *
 * Eleven copies of this used to live in eleven screen files, four of them written
 * differently and one of them producing `…?state=draft?lang=en`. Taking the URL
 * apart rather than concatenating is what makes the question stop coming up.
 */
export const localized = (path: string, locale: string): string => {
  if (!locale) return path
  const target = new URL(path, 'http://ket.local')
  const lang = new URLSearchParams(locale.replace(/^\?/, '')).get('lang')
  if (lang) target.searchParams.set('lang', lang)
  return `${target.pathname}${target.search}`
}

/**
 * A stable domain code shown in the reader's language.
 *
 * The code stays in the DOM as `data-value` so a stylesheet and a test can both
 * name it; only the words change. A code with no message key falls back to itself,
 * which is how the pseudo-locale shows up an untranslated selection immediately.
 */
export const selectionLabel = (_: Translator, prefix: string, group: string, value: unknown): string => {
  const raw = String(value ?? '')
  const key = `${prefix}.${group}.${raw}`
  return _.resolves(key) ? _(key) : raw
}
