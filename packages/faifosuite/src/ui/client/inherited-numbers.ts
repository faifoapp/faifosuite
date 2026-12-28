// A number field in the inherit mode is served as a plain decimal, so that a form sent
// before any script runs sends the number the server reads. The design system's runtime writes it
// in the reader's marks when the field enters the page or takes focus, but not when a view redraw
// changes the value of a field that is already there. This covers that redraw.

/** Ask the runtime to write a redrawn inheriting field again; it does so on the field's `focusin`. */
export const regroupRedrawnNumbers = (): void => {
  if (typeof document === 'undefined') return
  new MutationObserver((records) => {
    for (const { target } of records) {
      // Not bubbling: only the runtime's capturing listener is meant to hear it.
      if ((target as Element).matches('input[data-number-locale="inherit"]'))
        target.dispatchEvent(new Event('focusin'))
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['value'] })
}
