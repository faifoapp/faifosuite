/** Where the client's pages are kept on the document; every bundle's copy of them agrees on this name. */
export const CLIENT_PAGES = Symbol.for('faifosuite.client-pages')

type Registered = { modules: Iterable<readonly { match: (url: URL) => { download?: true } | undefined }[]> }

/** Whether the shell opens this address as one of the client's own pages, without a document. */
export const opensInClient = (href: string | URL): boolean => {
  const registry = (document as unknown as { [CLIENT_PAGES]?: Registered })[CLIENT_PAGES]
  const url = new URL(href, location.href)
  if (!registry || url.origin !== location.origin) return false
  for (const routes of registry.modules)
    for (const route of routes) {
      const match = route.match(url)
      if (match) return !match.download
    }
  return false
}
