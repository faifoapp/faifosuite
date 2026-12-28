import { rememberRowAnchor, restoreRowAnchor, tableRowParts, takeRowAnchor } from 'faifo-design'

/**
 * Loads a list whose rows open pages of their own. The row a click leaves from is kept with the history
 * entry, so Back puts it where it stood and gives its link the focus once the rows are shown again.
 */
export const loadAtRow = (root: HTMLElement, lifetime: AbortSignal, load: () => Promise<void>) => {
  root.addEventListener(
    'click',
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(link instanceof HTMLAnchorElement) || link.target || !tableRowParts(link)) return
      // A record shown over the list leaves the list where it is.
      if (new URL(link.href).pathname !== location.pathname) rememberRowAnchor(link)
    },
    { signal: lifetime },
  )
  const anchor = takeRowAnchor()
  void load().then(() => {
    if (!anchor || lifetime.aborted) return
    requestAnimationFrame(() => {
      if (!lifetime.aborted) restoreRowAnchor(root, anchor)
    })
  })
}
