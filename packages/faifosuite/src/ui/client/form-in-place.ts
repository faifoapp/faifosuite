import type { BrowserNavigation } from '@faifoapp/ketjs'
import { refusedForCompany } from './drawn-company.ts'

/**
 * Submits a native POST form without loading a new document.
 *
 * A form opts in with `data-in-place` (`RecordForm` `inPlace`) or through the screen's
 * scoped notice. Without script, the browser submits the form natively.
 *
 * With script the form is sent by `fetch`, asking for the shell's fragments like a link does:
 *  - a redirect (the command ran) goes where it points through `navigation.navigate`, the same
 *    soft path as a link click, so frame, sidebar and scroll of the rest stay;
 *  - any other answer is a fragment of the same screen with its refusals drawn (a status 4xx or a
 *    page with errors): the shell swaps it in, the typed values come back from the server, and
 *    focus and scroll are put back, with the first wrong field focused;
 *  - an answer the shell cannot apply reveals the form's own error notice. The first POST may
 *    have committed, so handling its response must never send a second POST.
 *
 * A form in flight ignores a second submit (a double press or Enter), and says so with
 * `aria-busy` and `data-submitting`.
 */

export const IN_PLACE_FORM = 'form[data-in-place]'

const FRAGMENTS = 'text/vnd.ket.fragments+html'

type Navigation = Pick<BrowserNavigation, 'navigate' | 'apply'>

const encode = (enctype: string, data: FormData): FormData | URLSearchParams => {
  if (enctype === 'multipart/form-data') return data
  const body = new URLSearchParams()
  for (const [name, value] of data) body.append(name, typeof value === 'string' ? value : value.name)
  return body
}

/** What a form with these values posts, asking for the shell's fragments like a link does. */
export const fragmentRequest = (data: FormData, enctype: string) => {
  const body = encode(enctype, data)
  const headers: Record<string, string> = { accept: `${FRAGMENTS}, text/html;q=0.9` }
  // The document runtime names the navigation header and its value; a form never spells
  // the protocol itself.
  const runtime = document.querySelector<HTMLElement>('[data-ket-navigation-header]')
  const navigationHeader = runtime?.dataset.ketNavigationHeader
  const navigationVersion = runtime?.dataset.ketNavigationVersion
  if (navigationHeader && navigationVersion) headers[navigationHeader] = navigationVersion
  if (body instanceof URLSearchParams)
    headers['content-type'] = 'application/x-www-form-urlencoded;charset=UTF-8'
  return { body, headers }
}

/** Whether the shell can swap this answer in. */
export const isFragments = (response: Response): boolean =>
  response.headers.get('content-type')?.toLowerCase().startsWith(FRAGMENTS) ?? false

const scrollers = (from: Element): Array<[Element, number, number]> => {
  const found: Array<[Element, number, number]> = []
  for (let node: Element | null = from; node; node = node.parentElement)
    if (node.scrollTop || node.scrollLeft) found.push([node, node.scrollLeft, node.scrollTop])
  return found
}

const focusFirstWrong = (form: HTMLFormElement | null): void => {
  if (!form) return
  const target =
    form.querySelector<HTMLElement>('[aria-invalid="true"]') ??
    form.querySelector<HTMLElement>('[data-ui="form-errors"], [data-ui="form-errors-group"]:not([hidden])')
  if (!target) return
  if (!target.matches('input, select, textarea, button, a[href], [tabindex]')) target.tabIndex = -1
  target.focus({ preventScroll: true })
}

/** Puts scroll and focus back once an answer is swapped in for this form, on its first wrong field. */
export const keepPlace = (form: HTMLFormElement): (() => void) => {
  const id = form.getAttribute('id')
  const marks = scrollers(form)
  const window0 = [window.scrollX, window.scrollY] as const
  return () =>
    requestAnimationFrame(() => {
      const next = id ? document.getElementById(id) : null
      window.scrollTo(window0[0], window0[1])
      for (const [node, left, top] of marks) if (node.isConnected) node.scrollTo(left, top)
      focusFirstWrong(next instanceof HTMLFormElement ? next : null)
    })
}

export const installFormInPlace = (signal: AbortSignal, navigation: Navigation): void => {
  const inFlight = new WeakSet<HTMLFormElement>()

  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target
      if (event.defaultPrevented || !(form instanceof HTMLFormElement)) return
      const screenNotice = form
        .closest('[data-ket-slot="backend.content"]')
        ?.querySelector<HTMLElement>(':scope > [data-in-place-scope="screen"]')
      if (!screenNotice && !form.matches(IN_PLACE_FORM)) return
      // Without a shell there is no slot to swap into; the form posts as it does without script.
      if (!document.querySelector('[data-ket-slot]')) return
      const control = event.submitter
      const submitter =
        control instanceof HTMLButtonElement || control instanceof HTMLInputElement ? control : null
      const method = submitter?.getAttribute('formmethod') ?? form.getAttribute('method') ?? 'get'
      const target = submitter?.getAttribute('formtarget') ?? form.getAttribute('target')
      const encoding = submitter?.getAttribute('formenctype') ?? form.getAttribute('enctype') ?? ''
      const enctype = encoding.toLowerCase()
      const destination = submitter?.getAttribute('formaction') ?? form.getAttribute('action')
      const action = new URL(destination || location.href, document.baseURI)
      if (
        action.origin !== location.origin ||
        method.toLowerCase() !== 'post' ||
        (target && target.toLowerCase() !== '_self') ||
        enctype === 'text/plain' ||
        form.closest('[data-ket-reload]') ||
        submitter?.closest('[data-ket-reload]')
      )
        return
      event.preventDefault()
      if (inFlight.has(form)) return
      const failure = form.querySelector<HTMLElement>('[data-in-place-error]')
      void send(form, action, submitter, enctype, failure, screenNotice)
    },
    { signal },
  )

  const send = async (
    form: HTMLFormElement,
    action: URL,
    submitter: HTMLButtonElement | HTMLInputElement | null,
    enctype: string,
    failure?: HTMLElement | null,
    screenNotice?: HTMLElement | null,
  ): Promise<void> => {
    const { body, headers } = fragmentRequest(new FormData(form, submitter), enctype)
    const restore = keepPlace(form)
    const buttons = Array.from(form.elements).filter(
      (control): control is HTMLButtonElement | HTMLInputElement =>
        (control instanceof HTMLButtonElement || control instanceof HTMLInputElement) &&
        control.type === 'submit' &&
        !control.disabled,
    )
    const showFailure = () => {
      if (signal.aborted || !form.isConnected) return
      if (!failure && screenNotice) {
        // Keep a screen-scoped refusal inside its form, including when a dialog covers the screen.
        failure = screenNotice.cloneNode(true) as HTMLElement
        failure.removeAttribute('data-in-place-scope')
        form.prepend(failure)
      }
      if (!failure) return
      failure.hidden = false
      failure.focus({ preventScroll: true })
    }
    inFlight.add(form)
    if (failure) failure.hidden = true
    form.setAttribute('aria-busy', 'true')
    form.dataset.submitting = 'true'
    for (const button of buttons) button.disabled = true
    try {
      const response = await fetch(action.href, {
        method: 'POST',
        body,
        headers,
        credentials: 'same-origin',
        signal,
      })
      // The reader was told that nothing ran; the form's own notice says that something may have.
      if (!form.isConnected || refusedForCompany(response)) {
        void response.body?.cancel()
        return
      }
      if (response.redirected && response.ok) {
        // The command ran; the redirect target was fetched with it. Read it again through the
        // shell so the move is the one a link makes (history, focus, scroll, events).
        void response.body?.cancel()
        // What was typed is saved: opening the answer asks nothing, unless the move itself fails.
        const { formSession } = form.dataset
        form.dataset.formSession = 'committed'
        try {
          await navigation.navigate(response.url, { fallback: 'error' })
        } catch (error) {
          if (formSession === undefined) delete form.dataset.formSession
          else form.dataset.formSession = formSession
          throw error
        }
        return
      }
      if (!isFragments(response)) {
        void response.body?.cancel()
        showFailure()
        return
      }
      await navigation.apply(response)
      restore()
    } catch {
      showFailure()
    } finally {
      inFlight.delete(form)
      if (form.isConnected) {
        form.removeAttribute('aria-busy')
        delete form.dataset.submitting
        for (const button of buttons) button.disabled = false
      }
    }
  }
}
