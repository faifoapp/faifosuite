/** What a click on held rows may still reach: the notice of a failed read, with its retry. */
const ALLOWED = '[data-ui="notice"]'

/**
 * Whether a click is on rows, headers or a pager that answer another query than the one in force.
 * `within` finds the regions they are drawn in.
 */
export const onStaleRows = (target: EventTarget | null, within: string, stale: () => boolean): boolean =>
  target instanceof Element && !!target.closest(within) && !target.closest(ALLOWED) && stale()

/**
 * Holds what the shown rows do from the moment a query is chosen until its rows are here. The
 * router and Stock's transfer workspace answer a link from the document, so the window has to hear the
 * click first; both leave a prevented click alone.
 */
export const holdStaleRows = (blocks: (target: EventTarget | null) => boolean, lifetime: AbortSignal) => {
  for (const kind of ['click', 'auxclick'])
    window.addEventListener(
      kind,
      (event) => {
        if (blocks(event.target)) event.preventDefault()
      },
      { capture: true, signal: lifetime },
    )
}
