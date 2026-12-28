import { scopeQuery } from '../../ui/scope.ts'

/** The companies, branches and language a page shows, as the query of a link that stays in them. */
export const productionScope = (url: URL): string => {
  const query = scopeQuery(url)
  return query ? `?${query}` : ''
}

/** The admin page a link asked to return to, or null for anything else (another site, a script). */
export const returnPath = (url: URL): string | null => {
  const raw = url.searchParams.get('returnTo')
  if (!raw?.startsWith('/admin/') || raw.startsWith('//') || raw.includes('\\')) return null
  // Checked again once resolved: dot segments (also percent-encoded ones) must not climb out of the admin.
  const target = new URL(raw, 'http://ket.local')
  return target.origin === 'http://ket.local' && target.pathname.startsWith('/admin/')
    ? `${target.pathname}${target.search}${target.hash}`
    : null
}

/** Where a page's Back goes: where the reader came from, else its list in the same companies, branches and language. */
export const recordBackHref = (url: URL, listPath: string): string =>
  returnPath(url) ?? `${listPath}${productionScope(url)}`

/** A record's own address with the way back the page was opened with, for its forms and after a save. */
export const keepReturn = (url: URL, href: string): string => {
  const back = returnPath(url)
  if (!back) return href
  const target = new URL(href, 'http://ket.local')
  target.searchParams.set('returnTo', back)
  return `${target.pathname}${target.search}`
}
