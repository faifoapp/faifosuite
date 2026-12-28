/**
 * The same path in the language currently being read.
 *
 * `?lang=` is how the backend switches locale, so every link a screen builds has
 * to carry it or the next click silently reverts. It takes the path apart rather
 * than appending a suffix: half the modules used to append `?lang=` and the other
 * half had to write a second helper to repair the ones that already had a query.
 */
export const inLocale = (url: URL, path: string): string => {
  const target = new URL(path, 'http://ket.local')
  const lang = url.searchParams.get('lang')
  if (lang) target.searchParams.set('lang', lang)
  return `${target.pathname}${target.search}`
}
