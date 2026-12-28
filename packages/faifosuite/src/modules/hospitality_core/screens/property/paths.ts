/** The property page with some of its address changed, and without a dialog, a record or an old result. */
export const propertyHref = (url: URL, changes: Record<string, string> = {}) => {
  const next = new URL(url)
  for (const key of ['dialog', 'item', 'locale', 'status', 'record']) next.searchParams.delete(key)
  for (const [key, value] of Object.entries(changes)) next.searchParams.set(key, value)
  return next.pathname + next.search
}
