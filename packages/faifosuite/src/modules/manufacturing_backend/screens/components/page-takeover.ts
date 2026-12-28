import { captureRecordDrafts, draftCheckKey } from '../../../../ui/client/record-runtime.tsx'
import type { RecordInitialDrafts } from '../../../../ui/client/record-runtime.tsx'
import { domHost, html, mount } from '@faifoapp/ketjs-view'
import type { HostNode, IslandController } from '@faifoapp/ketjs-view'
import { gridParts } from 'faifo-design'

/** The draft-name prefix the runtime gives the fields of one form; `''` when its names are already unique. */
export type FormPrefix = (form: string) => string

const unprefixed: FormPrefix = () => ''

/** A form with the grids that belong to it from outside: they post through their `form` attribute. */
const formScopes = (form: HTMLFormElement): Element[] => [
  form,
  ...[...form.elements].flatMap((control) =>
    !form.contains(control) && control.matches('[data-ui="fg-value"]') && control.parentElement
      ? [control.parentElement]
      : [],
  ),
]

/** What the reader typed in the server's page: changed fields only, under the names the runtime gives them. */
function captureDrafts(host: HTMLElement, prefixOf?: FormPrefix): RecordInitialDrafts {
  const values: Record<string, string> = {}
  const checks: Record<string, boolean> = {}
  // Without prefixes the page is one scope, which also holds the grids outside their form.
  const scopes: (readonly [prefix: string, scope: Element])[] = prefixOf
    ? [...host.querySelectorAll<HTMLFormElement>('form[id]')].flatMap((form) =>
        formScopes(form).map((scope) => [prefixOf(form.id), scope] as const),
      )
    : [['', host]]
  for (const [prefix, scope] of scopes) {
    const typed = captureRecordDrafts(scope)
    for (const [name, value] of Object.entries(typed.values))
      if (value !== typed.initialValues[name]) values[prefix + name] = value
    for (const [key, checked] of Object.entries(typed.checks)) {
      if (checked === typed.initialChecks[key]) continue
      const [name = '', value = ''] = key.split('\u0000')
      checks[draftCheckKey(prefix + name, value)] = checked
      if (checked) values[prefix + name] = value
    }
  }
  return { values, checks }
}

/** Fields whose caret, selection or open picker the browser does not tell, so it cannot be carried over. */
const OPAQUE_FIELDS =
  'select, input[type="number"], input[type="date"], input[type="time"], input[type="datetime-local"]'

const isBusy = (host: HTMLElement) => {
  const active = document.activeElement
  if (host.matches(':active')) return true
  if (!active || !host.contains(active)) return false
  // A grid holds the cell being edited, its active cell and its undo steps, none of which carry over.
  return active.matches(OPAQUE_FIELDS) || gridParts(active) !== null
}

/** Runs `takeOver` at once, or after the reader leaves the field being edited and ends any press on the page. */
function whenIdle(host: HTMLElement, lifetime: AbortSignal, takeOver: () => void) {
  if (!isBusy(host)) {
    takeOver()
    return
  }
  const waiting = new AbortController()
  const signal = AbortSignal.any([lifetime, waiting.signal])
  // The focus has moved, and a click has reached its button, once the current task ends.
  const settle = () =>
    setTimeout(() => {
      if (signal.aborted || isBusy(host)) return
      waiting.abort()
      takeOver()
    })
  for (const type of ['focusout', 'pointerup', 'pointercancel', 'keyup'])
    document.addEventListener(type, settle, { signal })
  // A native submit leaves this page, and its answer brings the runtime again.
  document.addEventListener('submit', (event) => event.defaultPrevented || waiting.abort(), { signal })
}

type TextControl = HTMLInputElement | HTMLTextAreaElement

const isText = (element: Element): element is TextControl =>
  element instanceof HTMLTextAreaElement || element instanceof HTMLInputElement

/** Remembers the focused control and its caret; the answer finds both in the page that replaced it. */
function rememberFocus(host: HTMLElement, prefixOf: FormPrefix = unprefixed): () => void {
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || !host.contains(active)) return () => {}
  const { tagName, id } = active
  const name = active.getAttribute('name')
  const value = active.matches('button, [type="radio"]') ? active.getAttribute('value') : null
  const href = active.getAttribute('href')
  const form = 'form' in active && active.form instanceof HTMLFormElement ? active.form.id : ''
  const caret = isText(active) ? ([active.selectionStart, active.selectionEnd] as const) : null
  const matches = (candidate: HTMLElement) => {
    if (candidate.tagName !== tagName) return false
    if (href) return candidate.getAttribute('href') === href
    const owner = 'form' in candidate && candidate.form instanceof HTMLFormElement ? candidate.form.id : ''
    if (owner !== form) return false
    const own = candidate.getAttribute('name')
    if (name)
      return own === prefixOf(form) + name || own === name
        ? value === null || candidate.getAttribute('value') === value
        : false
    return form && candidate instanceof HTMLButtonElement
      ? !own && candidate.type === 'submit'
      : !!id && candidate.id === id
  }
  return () => {
    const next = [...host.querySelectorAll<HTMLElement>(tagName)].find(matches)
    if (!next) return
    next.focus({ preventScroll: true })
    if (!isText(next) || !caret) return
    if (caret[0] !== null) next.setSelectionRange(caret[0], caret[1])
  }
}

/** Keeps the server's page usable until the browser can mount the record runtime in its place. */
export const takeOverPage = (
  island: string,
  makePage: (drafts: RecordInitialDrafts) => IslandController,
  prefixOf?: FormPrefix,
): IslandController => ({
  view: () => html``,
  mount({ root, lifetime }) {
    const host = (root as unknown as HTMLElement)
      .closest('[data-record-page-runtime]')
      ?.querySelector<HTMLElement>('[data-record-page-ssr]')
    if (!host) return
    whenIdle(host, lifetime, () => {
      const restoreFocus = rememberFocus(host, prefixOf)
      const controller = makePage(captureDrafts(host, prefixOf))
      // The controller only handles forms owned by its nearest record island host.
      host.dataset.ketIsland = island
      host.replaceChildren()
      const node = host as unknown as HostNode
      const view = mount(domHost(document), node, controller.view)
      controller.mount?.({
        root: host as unknown as Parameters<NonNullable<IslandController['mount']>>[0]['root'],
        lifetime,
      })
      restoreFocus()
      lifetime.addEventListener(
        'abort',
        () => {
          view.dispose()
          controller.dispose?.()
        },
        { once: true },
      )
    })
  },
})
