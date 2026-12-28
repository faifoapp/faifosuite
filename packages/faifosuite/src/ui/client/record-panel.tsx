import {
  createRoot,
  domHost,
  effect,
  html,
  type HostNode,
  type JSXChild,
  type Signal,
} from '@faifoapp/ketjs-view'
import { Button, CountBadge, Icon, IconButton, type IconSource } from 'faifo-design'
import { iconX } from 'faifo-design/icons'

type PanelAction = {
  id: string
  label: string
  icon: IconSource
  open: Signal<boolean>
  count: () => number
  countLabel: (count: number) => string
}

export const RecordPanelAction = (action: PanelAction) => (
  <span class="ks-panel-action">
    <Button
      id={action.id}
      icon={action.icon}
      label={action.label}
      controls={`${action.id}-panel`}
      expanded={action.open()}
    />
    {action.count() > 0 && (
      <span class="ks-panel-count">
        <CountBadge count={action.count()} label={action.countLabel(action.count())} announce />
      </span>
    )}
  </span>
)

type PanelContent = {
  closeLabel: string
  header: () => JSXChild
  body: () => JSXChild
}

/** A non-modal companion to the record. Keep its content outside the host
 * form and its stacking context, but tie its lifetime to the record island. */
export function bindRecordPanel(
  root: HTMLElement,
  action: PanelAction,
  signal: AbortSignal,
  content: PanelContent,
) {
  const doc = root.ownerDocument
  const panel = doc.createElement('aside')
  panel.id = `${action.id}-panel`
  panel.className = 'ks-record-panel'
  // Portals beside the shell need the same Faifo Design scope as the form.
  panel.setAttribute('data-faifo-design', '')
  panel.dataset.presentation = 'grouped'
  panel.dataset.density = 'compact'
  panel.setAttribute('aria-label', action.label)
  panel.hidden = true
  doc.body.append(panel)
  const view = createRoot(domHost(doc), panel as unknown as HostNode)
  const disposeContent = effect(() => {
    const header = (
      <header class="ks-record-panel-heading">
        {content.header()}
        <IconButton id={`${action.id}-close`} label={content.closeLabel} icon={<Icon icon={iconX} />} />
      </header>
    )
    view.render(html`${header}${content.body()}`)
  })
  const trigger = () => root.querySelector<HTMLButtonElement>(`#${action.id}`)
  const close = () => {
    action.open.set(false)
    trigger()?.focus({ preventScroll: true })
  }
  const stop = effect(() => {
    const count = action.count()
    const label = count ? `${action.label}, ${action.countLabel(count)}` : action.label
    trigger()?.setAttribute('aria-label', label)
    const open = action.open()
    if (open === panel.hidden) {
      panel.hidden = !open
      if (open) panel.querySelector<HTMLButtonElement>(`#${action.id}-close`)?.focus({ preventScroll: true })
    }
  })
  signal.addEventListener(
    'abort',
    () => {
      stop()
      disposeContent()
      view.dispose({ remove: true })
      panel.remove()
    },
    { once: true },
  )
  root.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element)) return
      if (event.target.closest(`#${action.id}`)) {
        if (action.open.peek()) close()
        else action.open.set(true)
      }
    },
    { signal },
  )
  panel.addEventListener(
    'click',
    (event) => {
      if (event.target instanceof Element && event.target.closest(`#${action.id}-close`)) close()
    },
    { signal },
  )
  root.ownerDocument.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !action.open.peek()) return
      event.preventDefault()
      close()
    },
    { signal },
  )
  return panel
}
