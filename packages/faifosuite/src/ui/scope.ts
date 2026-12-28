/**
 * The address parameters that say whose data a page shows and in which language. A link, a list read
 * or a Back address that drops one of them, or one of its repeated values, shows another scope.
 */
export const SCOPE_KEYS: readonly string[] = ['lang', 'company', 'companies', 'branch', 'branches']

/** Put every scope value of `from` on `to`, repeated ones included. Keys `from` lacks are left alone. */
export function copyScope(from: URL, to: URL): URL {
  for (const key of SCOPE_KEYS) {
    const values = from.searchParams.getAll(key)
    if (!values.length) continue
    to.searchParams.delete(key)
    for (const value of values) to.searchParams.append(key, value)
  }
  return to
}

export const sameScopeValue = (left: URL, right: URL, key: string): boolean => {
  const values = right.searchParams.getAll(key)
  const compared = left.searchParams.getAll(key)
  return compared.length === values.length && compared.every((value, index) => value === values[index])
}

export const sameScope = (left: URL, right: URL): boolean =>
  SCOPE_KEYS.every((key) => sameScopeValue(left, right, key))

/** A path in the scope `from` shows, whether or not it already has a query. */
export const inScope = (from: URL, path: string): string => {
  const target = copyScope(from, new URL(path, 'http://ket.local'))
  return `${target.pathname}${target.search}`
}

/** The same for a page's view, which reads the address it shows from its frame. */
export const inFrameScope = (frame: { collectionUrl?: string }, path: string): string =>
  inScope(new URL(frame.collectionUrl ?? '/', 'http://ket.local'), path)

/** The scope as hidden form fields: a repeated value is one field each. */
export const scopeFields = (url: URL): Record<string, string[]> =>
  Object.fromEntries(
    SCOPE_KEYS.flatMap((key) => (url.searchParams.has(key) ? [[key, url.searchParams.getAll(key)]] : [])),
  )

/**
 * The scope for a control that holds one value for each name. A repeated key is left out, since one
 * of its values would name another scope; the island behind the control keeps it in the address.
 */
export const singleScopeFields = (url: URL): Record<string, string> =>
  Object.fromEntries(
    Object.entries(scopeFields(url)).flatMap(([key, values]) =>
      values.length === 1 ? [[key, values[0]!]] : [],
    ),
  )

/** The scope as a query, for a read that is sent beside the page's address. */
export const scopeQuery = (from: URL): string => inScope(from, '/').replace(/^\/\??/, '')
