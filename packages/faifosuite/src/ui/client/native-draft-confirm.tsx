import { ConfirmDialog, attachClientModalInteractions } from 'faifo-design'
import { domHost, mount } from '@faifoapp/ketjs-view'
import type { HostNode } from '@faifoapp/ketjs-view'
import { nativeDraftMessages } from './native-draft-messages.ts'

const pending = new WeakMap<Document, Promise<boolean>>()

type Question = { title: string; keep: string; accept: string; variant: 'primary' | 'destructive' }

/** One disposable in-app question. The caller retains its draft and validates the departure identity. */
export function confirmNativeDraft(
  document: Document,
  message: string,
  signal: AbortSignal,
  intent: 'discard' | 'save' | Question = 'discard',
): Promise<boolean> {
  const existing = pending.get(document)
  if (existing) return Promise.resolve(false)
  if (signal.aborted) return Promise.resolve(false)
  let resolve!: (accepted: boolean) => void
  const result = new Promise<boolean>((done) => {
    resolve = done
  })
  pending.set(document, result)
  const locale = new URL(document.location.href).searchParams.get('lang') ?? document.documentElement.lang
  const words = nativeDraftMessages[locale.startsWith('vi') ? 'vi' : 'en']
  const question: Question =
    typeof intent === 'object'
      ? intent
      : intent === 'save'
        ? { title: words.saveTitle, keep: words.keep, accept: words.save, variant: 'primary' }
        : { title: words.title, keep: words.keep, accept: words.discard, variant: 'destructive' }
  const root = document.createElement('div')
  root.dataset.faifoDesign = ''
  document.body.append(root)
  const view = mount(domHost(document), root as unknown as HostNode, () => (
    <ConfirmDialog
      id="native-draft-confirm"
      mode="client"
      title={question.title}
      message={message}
      closeHref="#"
      closeLabel={question.keep}
      confirmLabel={question.accept}
      confirmVariant={question.variant}
      confirmValue="native-draft-discard"
    />
  ))
  // Attached to its own root: over an open dialog, the document's first modal is the dialog behind it.
  const interactions = attachClientModalInteractions(root)
  // The page behind rests while it is asked. A call in its dock stays operable, as it does over any dialog.
  const resting = [...document.body.children].filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement &&
      element !== root &&
      !element.inert &&
      !element.matches('[data-ui="dock-region"]') &&
      !element.querySelector('[data-ui="dock-region"]'),
  )
  for (const element of resting) element.inert = true
  let settled = false
  const finish = (accepted: boolean) => {
    if (settled) return
    settled = true
    signal.removeEventListener('abort', abort)
    root.removeEventListener('click', click, true)
    // First, so the control that held the focus can take it back.
    for (const element of resting) element.inert = false
    interactions()
    view.dispose()
    root.remove()
    pending.delete(document)
    resolve(accepted)
  }
  const abort = () => finish(false)
  const click = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null
    const accepted = !!target?.closest('button[value="native-draft-discard"]')
    if (
      !accepted &&
      !target?.closest('[data-ui="modal-close"], [data-ui="modal-backdrop"], [data-client-modal-close]')
    )
      return
    event.preventDefault()
    event.stopImmediatePropagation()
    finish(accepted)
  }
  root.addEventListener('click', click, true)
  signal.addEventListener('abort', abort, { once: true })
  return result
}
