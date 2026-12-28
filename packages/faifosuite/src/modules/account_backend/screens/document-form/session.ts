// The session behind each new-document form on screen. It locks every field while the command is on its
// way, keeps the draft through a refusal, and after a lost answer repeats exactly what was sent.
import type { BrowserBehavior, BrowserNavigation } from '@faifoapp/ketjs'
import { attachForm, effect, valuesFromFormData } from '@faifoapp/ketjs-view'
import type { FormContract, FormValues } from '@faifoapp/ketjs-view'
import { createWriteForm, saidIssue, writeTransport } from '../../../../ui/client/write-form.ts'
import { documentPageWords } from '../document-pending/words.ts'
import { DOCUMENT_FORM_HEADER, type DocumentIssue } from './reply.ts'
import { DOCUMENT_FORMS } from './schema.ts'

const SELECTOR = Object.keys(DOCUMENT_FORMS)
  .map((scope) => `form[data-scope="${scope}"][data-in-place]`)
  .join()

/** Attributes, not properties: each form has a field named "id", and the payment form one named "action". */
const attributeOf = (form: HTMLFormElement, name: string) => form.getAttribute(name) ?? ''

const fieldOf = (form: HTMLFormElement, name: string): HTMLElement | null => {
  const control = form.querySelector(`[name="${CSS.escape(name)}"]`)
  return control?.closest<HTMLElement>('[data-ui="form-field"]') ?? null
}

/** The control a reader can stand in: a picker keeps its value apart from the box it is typed in. */
const controlOf = (form: HTMLFormElement, name: string): HTMLElement | null =>
  fieldOf(form, name)?.querySelector<HTMLElement>('[role="combobox"], [data-ui="form-control"]') ?? null

/** Ties a picker's box to its error. The form itself describes the hidden field that keeps the value. */
const describePicker = (control: HTMLElement | null, errorId: string, wrong: boolean) => {
  if (control?.getAttribute('role') !== 'combobox') return
  const ids = new Set((control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean))
  if (wrong) ids.add(errorId)
  else ids.delete(errorId)
  if (ids.size) control.setAttribute('aria-describedby', [...ids].join(' '))
  else control.removeAttribute('aria-describedby')
}

/** One new document: what it posts, and what its answers mean. */
export const openDocumentForm = (
  contract: FormContract,
  form: {
    action: string
    lang: 'vi' | 'en'
    /** What the form carries beside the fields a reader fills in; its id is the document's. */
    hidden: FormValues
    initial: FormValues
    /** The document is recorded; goes to the page after it. */
    recorded: (location: string) => Promise<void>
  },
) => {
  const { action, lang, hidden, initial, recorded } = form
  const words = documentPageWords[lang]
  return createWriteForm<FormValues, string>(contract, {
    lang,
    recordId: String(hidden.id),
    revision: null,
    initial,
    // The document takes the id the form was drawn with, so sending again records it once.
    mutationId: () => String(hidden.id),
    say: () => words['form.required'],
    words: { forbidden: words['form.refused'] },
    transport: writeTransport(
      ({ values, mutationId }, signal) => {
        const body = new URLSearchParams()
        for (const [name, value] of Object.entries({ ...hidden, ...values, id: mutationId }))
          body.set(name, String(value ?? ''))
        return fetch(action, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { accept: 'application/json', [DOCUMENT_FORM_HEADER]: '1' },
          body,
          signal,
        })
      },
      async (body, { values, mutationId }) => {
        const { location, issues } = body as Partial<{ location: string; issues: DocumentIssue[] }>
        if (issues)
          return { status: 'invalid', issues: issues.map(({ field, message }) => saidIssue(field, message)) }
        if (!location) return null
        await recorded(location)
        return { status: 'committed', accepted: values, revision: mutationId, value: location }
      },
    ),
  })
}

const open = (form: HTMLFormElement, contract: FormContract, navigation: BrowserNavigation) => {
  const names = Object.keys(contract.schema.fields)
  const entries = Object.entries(valuesFromFormData(new FormData(form)))
  const write = openDocumentForm(contract, {
    action: attributeOf(form, 'action'),
    lang: form.ownerDocument.documentElement.lang === 'en' ? 'en' : 'vi',
    hidden: Object.fromEntries(entries.filter(([name]) => !names.includes(name))),
    initial: Object.fromEntries(entries.filter(([name]) => names.includes(name))),
    recorded: async (location) => {
      // The form stays locked until the page after it stands in its place.
      form.dataset.formSession = 'committed'
      await navigation.navigate(location, { fallback: 'reload' }).catch(() => {})
    },
  })
  const { session, state } = write

  for (const name of names) {
    const field = fieldOf(form, name)
    if (!field) continue
    const error = form.ownerDocument.createElement('small')
    error.id = `${attributeOf(form, 'id') || form.dataset.scope}-${name}-refused`
    error.dataset.ui = 'form-error'
    error.classList.add('ks-form-error')
    error.dataset.formError = name
    error.hidden = true
    field.append(error)
  }
  const summary = form.ownerDocument.createElement('ul')
  summary.dataset.ui = 'form-errors'
  summary.classList.add('fd-form-errors')
  summary.setAttribute('role', 'alert')
  summary.tabIndex = -1
  const unknown = form.querySelector<HTMLElement>('[data-in-place-error]')

  const detach = attachForm(form, session, {
    // The controls and their pickers hold what is typed; the session reads them.
    write: () => {},
    control: (issue) => (issue.field === null ? null : controlOf(form, issue.field)),
    formatIssue: write.say,
    onOutcome: ({ status }) => {
      if (status === 'unknown') unknown?.focus({ preventScroll: true })
      // A reason that names no field is read where it is written.
      if ((status === 'invalid' || status === 'refused') && !form.contains(form.ownerDocument.activeElement))
        summary.focus()
    },
  })
  const stop = effect(() => {
    const status = session.status()
    if (unknown) unknown.hidden = status !== 'unknown'
    if (!session.submitted()) return
    const { errors, messages } = state()
    // What a native answer drew belongs to the submit before this one.
    for (const old of form.querySelectorAll(
      '[data-ui="form-errors"], [data-ui="form-error"]:not([data-form-error])',
    ))
      if (old !== summary) old.remove()
    for (const error of form.querySelectorAll<HTMLElement>('[data-form-error]')) {
      const wrong = Object.hasOwn(errors, error.dataset.formError!)
      error.hidden = !wrong
      error.closest<HTMLElement>('[data-ui="form-field"]')!.dataset.invalid = String(wrong)
      describePicker(controlOf(form, error.dataset.formError!), error.id, wrong)
    }
    summary.replaceChildren(
      ...messages.map((message) => {
        const item = form.ownerDocument.createElement('li')
        item.textContent = message
        return item
      }),
    )
    if (!messages.length) summary.remove()
    else if (!summary.isConnected) form.prepend(summary)
  })
  form.dataset.formSession = 'open'
  return () => {
    stop()
    detach()
    write.dispose()
  }
}

/** Gives every new-document form of the shell its session, and ends it when the form leaves. */
export const documentFormSessions: BrowserBehavior = ({ document, navigation, lifetime }) => {
  const held = new Map<HTMLFormElement, () => void>()
  const follow = () => {
    for (const [form, close] of held)
      if (!form.isConnected) {
        held.delete(form)
        close()
      }
    for (const form of document.querySelectorAll<HTMLFormElement>(SELECTOR))
      if (!held.has(form)) held.set(form, open(form, DOCUMENT_FORMS[form.dataset.scope!]!, navigation))
  }
  follow()
  const observer = new MutationObserver(follow)
  observer.observe(document.querySelector('[data-ket-slot="backend.content"]') ?? document.body, {
    childList: true,
  })
  document.addEventListener('ket:navigation-complete', follow, { signal: lifetime })
  return () => {
    observer.disconnect()
    for (const close of held.values()) close()
    held.clear()
  }
}
