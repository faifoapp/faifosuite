import type { BrowserNavigation } from '@faifoapp/ketjs'
import { SUBMIT_REFUSED } from './drawn-company.ts'
import { guardLeaving, sameAddress } from './leave-guard.ts'
import { confirmNativeDraft } from './native-draft-confirm.tsx'

/** Full-page native forms: the server owns draft values and the host owns navigation. */
export const nativeFormValues = (form: HTMLFormElement, except: readonly Element[] = []): string =>
  JSON.stringify(
    Array.from(form.elements).flatMap<unknown>((element) => {
      if (except.some((host) => host.contains(element))) return []
      if (!['INPUT', 'SELECT', 'TEXTAREA'].includes(element.tagName)) return []
      const field = element as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      if (!field.name) return []
      if (field.type === 'checkbox' || field.type === 'radio')
        return [[field.name, field.value, (field as HTMLInputElement).checked]]
      if (field.type === 'select-multiple')
        return [
          [
            field.name,
            Array.from((field as HTMLSelectElement).selectedOptions).map((option) => option.value),
          ],
        ]
      return [[field.name, field.value]]
    }),
  )

type DraftBaseline = {
  values: string
  initialDraft: boolean
  /** Islands of the form that have not drawn their controls yet. */
  waiting: Element[]
}

const empty = (host: Element): boolean => !host.childElementCount
const emptyIslands = (form: HTMLFormElement): Element[] =>
  Array.from(form.querySelectorAll('[data-island]')).filter(empty)
type GuardOptions = {
  navigation?: Pick<BrowserNavigation, 'navigate'>
  ask?: (message: string, signal: AbortSignal) => Promise<boolean>
}
export const installNativeFormGuard = (
  document: Document,
  lifetime: AbortSignal,
  options: GuardOptions = {},
): (() => void) => {
  const baselines = new WeakMap<HTMLFormElement, DraftBaseline>()
  let approvedUnload = false
  let pending: symbol | null = null
  let approvedSubmit: HTMLFormElement | null = null
  const forms = () =>
    [...document.querySelectorAll<HTMLFormElement>('form[data-unsaved-prompt]')].filter(
      (form) => !form.closest('[role="dialog"]'),
    )
  // A page the client opens mounts its islands into empty hosts, so a form's own fields can arrive
  // after the form. Until they have, and unless the reader got there first, they are not a draft.
  const touched = new WeakSet<HTMLFormElement>()
  const capture = () => {
    for (const form of forms()) {
      const held = baselines.get(form)
      if (!held) {
        baselines.set(form, {
          values: nativeFormValues(form),
          initialDraft: form.dataset.initialDraft === 'true',
          waiting: emptyIslands(form),
        })
        continue
      }
      if (!held.waiting.length) continue
      const drawn = held.waiting.filter((host) => !empty(host))
      held.waiting = emptyIslands(form)
      // Whoever reached the form first keeps a draft only when something they were given has changed.
      if (!touched.has(form) || (drawn.length && nativeFormValues(form, drawn) === held.values))
        held.values = nativeFormValues(form)
    }
  }
  const touch = (event: Event) => {
    // An island announcing its first value is not the reader typing one.
    if (event.type === 'input' && !event.isTrusted) return
    const target = event.target as (Element & { form?: HTMLFormElement | null }) | null
    const form = target?.form ?? target?.closest?.('form')
    if (form) touched.add(form)
  }
  for (const type of ['pointerdown', 'keydown', 'input'])
    document.addEventListener(type, touch, { capture: true, signal: lifetime })
  capture()
  const observer = new MutationObserver(capture)
  observer.observe(document.body, { childList: true, subtree: true })
  const draft = () =>
    forms().find((form) => {
      const baseline = baselines.get(form)
      // A session that recorded its form has nothing left to lose.
      if (form.dataset.formSession === 'committed') return false
      return baseline && (baseline.initialDraft || nativeFormValues(form) !== baseline.values)
    })
  const navigate = (href: string) => {
    if (options.navigation && new URL(href, location.href).origin === new URL(location.href).origin)
      void options.navigation.navigate(href, { fallback: 'reload', signal: lifetime }).catch(() => {
        approvedUnload = false
      })
    else location.assign(href)
  }
  const ask = (form: HTMLFormElement, proceed: () => void, signal = lifetime, refuse = () => {}) => {
    if (pending || signal.aborted) return refuse()
    const question = (pending = Symbol('question'))
    const answered = () => {
      if (pending === question) pending = null
    }
    // The navigation that asked was overtaken by another one, which may ask at once.
    signal.addEventListener('abort', answered, { once: true })
    const identity = nativeFormValues(form),
      from = location.href
    void (
      options.ask?.(form.dataset.unsavedPrompt ?? '', signal) ??
      confirmNativeDraft(document, form.dataset.unsavedPrompt ?? '', signal)
    ).then(
      (accepted) => {
        answered()
        // A reply belongs to this form, its exact draft and location, never a later screen.
        if (
          !accepted ||
          signal.aborted ||
          form.isConnected === false ||
          nativeFormValues(form) !== identity ||
          location.href !== from
        )
          return refuse()
        approvedUnload = true
        proceed()
      },
      () => {
        answered()
        refuse()
      },
    )
  }
  const prevent = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  document.addEventListener(
    'click',
    (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const anchor =
        event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!anchor || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return
      const target = new URL(anchor.href, location.href),
        current = new URL(location.href)
      if (
        target.origin === current.origin &&
        target.pathname === current.pathname &&
        target.search === current.search
      )
        return
      const form = draft()
      if (!form) return
      prevent(event)
      ask(form, () => navigate(target.href))
    },
    { capture: true, signal: lifetime },
  )
  document.addEventListener(
    'submit',
    (event) => {
      if (event.defaultPrevented) return
      if (approvedSubmit && event.target === approvedSubmit) {
        approvedSubmit = null
        return
      }
      const form = draft()
      if (!form) return
      if (event.target === form) {
        // A form session sends without leaving, so a refused draft keeps its unload protection.
        if (form.dataset.formSession) return
        queueMicrotask(() => {
          if (!event.defaultPrevented) approvedUnload = true
        })
        return
      }
      prevent(event)
      const target = event.target as HTMLFormElement,
        submitter = event.submitter
      ask(form, () => {
        if (!target.isConnected || typeof target.requestSubmit !== 'function') {
          approvedUnload = false
          return
        }
        approvedSubmit = target
        target.requestSubmit(submitter)
        approvedSubmit = null
        // A refused native constraint validation must keep unload protection.
        if (!target.checkValidity()) approvedUnload = false
      })
    },
    { capture: true, signal: lifetime },
  )
  // Back, Forward and what the client opens by itself: the router asks, with the address and the
  // entries around it as they were. The browser asks when the document itself goes.
  guardLeaving(
    document,
    {
      dirty: () => !approvedUnload && draft() !== undefined,
      loses: (to, mode) => mode !== 'replace' || !sameAddress(to, location),
      ask: (signal) => {
        const form = draft()
        if (!form) return Promise.resolve(true)
        return new Promise((resolve) =>
          ask(
            form,
            () => resolve(true),
            AbortSignal.any([lifetime, signal]),
            () => resolve(false),
          ),
        )
      },
      release: () => {
        approvedUnload = true
      },
    },
    lifetime,
  )
  document.addEventListener(
    'ket:navigation-complete',
    () => {
      approvedUnload = false
      capture()
    },
    { signal: lifetime },
  )
  document.addEventListener(
    'ket:navigation-error',
    () => {
      approvedUnload = false
      capture()
    },
    { signal: lifetime },
  )
  // The form was held back before it left: what was typed is still only here.
  document.addEventListener(SUBMIT_REFUSED, () => (approvedUnload = false), { signal: lifetime })
  return () => observer.disconnect()
}
