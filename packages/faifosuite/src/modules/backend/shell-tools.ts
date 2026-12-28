// Two tools Faifo Design binds once, to the elements of the first document. A warm shell replaces
// those elements, so without this the search button turns into a plain link and the settings filter
// does nothing. Attaching the whole runtime again would answer every key twice.
import type { BrowserBehavior, BrowserBehaviorContext } from '@faifoapp/ketjs'

const LAUNCHER = '[data-ui="global-search-trigger"]'
const DIALOG = '[data-ui="global-search-dialog"]'
const FORM = '[data-ui="global-search"]'
const INPUT = '[data-ui="global-search-input"]'

/** Keep the bound search button and dialog, with the address and query of the page now shown. */
const keepSearchBound = ({ document, lifetime }: BrowserBehaviorContext) => {
  const launcher = document.querySelector<HTMLAnchorElement>(LAUNCHER)
  const dialog = document.querySelector<HTMLDialogElement>(DIALOG)
  if (!launcher || !dialog) return
  document.addEventListener(
    'ket:navigation-complete',
    () => {
      const freshLauncher = document.querySelector<HTMLAnchorElement>(LAUNCHER)
      const freshDialog = document.querySelector<HTMLDialogElement>(DIALOG)
      const form = dialog.querySelector(FORM)
      const freshForm = freshDialog?.querySelector(FORM)
      // The runtime shows the shortcut on the button it has bound; an app's own search has no dialog.
      const bound =
        launcher.querySelector<HTMLElement>('[data-ui="global-search-shortcut"]')?.hidden === false
      if (!bound || !freshLauncher || !freshDialog || !form || !freshForm || freshLauncher === launcher)
        return
      launcher.href = freshLauncher.href
      form.setAttribute('action', freshForm.getAttribute('action') ?? '')
      const input = form.querySelector<HTMLInputElement>(INPUT)
      if (input) input.value = freshForm.querySelector<HTMLInputElement>(INPUT)?.value ?? ''
      freshLauncher.replaceWith(launcher)
      freshDialog.replaceWith(dialog)
    },
    { signal: lifetime },
  )
}

const plain = (value: string | null | undefined) =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase()
    .trim()

/** The same narrowing Faifo Design does: a module whose name matches keeps all its links. */
const narrow = (directory: Element, query: string) => {
  const term = plain(query)
  const all = (root: Element, part: string) => [
    ...root.querySelectorAll<HTMLElement>(`[data-ui="settings-directory-${part}"]`),
  ]
  let shown = 0
  for (const section of all(directory, 'section')) {
    let inSection = 0
    for (const module of all(section, 'module')) {
      const whole = !term || plain(all(module, 'module-title')[0]?.textContent).includes(term)
      let inModule = 0
      for (const link of all(module, 'link')) {
        const matches = whole || plain(link.textContent).includes(term)
        const item = link.closest('li')
        if (item) item.hidden = !matches
        if (matches) inModule++
      }
      module.hidden = !inModule
      inSection += inModule
    }
    section.hidden = !inSection
    shown += inSection
  }
  for (const empty of all(directory, 'empty')) empty.hidden = !term || shown > 0
}

/** Narrow the settings page as its search is typed in, whenever the page was opened. */
const filterSettings = ({ document, lifetime }: BrowserBehaviorContext) => {
  const field = (event: Event) => {
    const input = event.target
    if (!(input instanceof HTMLInputElement) || input.dataset.ui !== 'settings-directory-search-input') return
    const directory = input.closest('[data-ui="settings-directory"]')
    return directory ? { input, directory } : undefined
  }
  document.addEventListener(
    'input',
    (event) => {
      const found = field(event)
      if (found) narrow(found.directory, found.input.value)
    },
    { signal: lifetime },
  )
  document.addEventListener(
    'keydown',
    (event) => {
      const found = event.key === 'Escape' ? field(event) : undefined
      if (!found?.input.value) return
      event.preventDefault()
      found.input.value = ''
      narrow(found.directory, '')
    },
    { signal: lifetime },
  )
}

/** Both start with the document, before the client pages come. */
export const shellTools: BrowserBehavior = (context) => {
  keepSearchBound(context)
  filterSettings(context)
}
