import type { BrowserNavigation } from '@faifoapp/ketjs'
import { DRAWN_COMPANY_CHECK, DRAWN_COMPANY_COOKIE } from '../drawn-company.ts'
import {
  companyWords,
  drawnCompany,
  drawnCompanyHeader,
  refusedForCompany,
  SUBMIT_REFUSED,
} from './drawn-company.ts'
import { fragmentRequest, isFragments, keepPlace } from './form-in-place.ts'
import { releaseDrafts } from './leave-guard.ts'
import { confirmNativeDraft } from './native-draft-confirm.tsx'

const EXEMPT = new Set(['/admin/context', '/flow/context', '/login', '/logout'])

/** How long a form whose answer is being opened ignores another press; a page left alone is usable again. */
const LEAVING = 5000

const fileName = (disposition: string): string => {
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition)?.[1]
  if (encoded)
    try {
      return decodeURIComponent(encoded.trim())
    } catch {
      // The plain name stands beside it.
    }
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(disposition)
  return (plain?.[1] ?? plain?.[2] ?? '').trim()
}

const saveFile = (file: Blob, name: string): void => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** The browser sends the line breaks of a form as CRLF; `fetch` does so only for multipart. */
const withFormLines = (body: FormData | URLSearchParams): FormData | URLSearchParams => {
  if (body instanceof FormData) return body
  const lines = (value: string) => value.replace(/\r\n|\r|\n/g, '\r\n')
  return new URLSearchParams([...body].map(([name, value]) => [lines(name), lines(value)]))
}

/**
 * A form the browser would post by itself leaves the page before its answer is known, and a refusal would
 * take what was typed with it. So it is sent from here, and the page is left only for an answer that says
 * where to go. The server is asked about the company first: while it cannot be reached nothing is sent, and
 * the reader may send the form again. The company may still change after that question; the write names
 * its company too, and its own refusal finds the form still on screen.
 *
 * What is sent is what the form held when it was submitted. The page stays usable meanwhile, so an answer
 * never takes what was typed since without a question: not from this form, nor from a page opened after it.
 */
export const installDrawnForms = (
  document: Document,
  lifetime: AbortSignal,
  navigation: Pick<BrowserNavigation, 'apply'>,
  write: typeof fetch,
): void => {
  const window = document.defaultView
  if (!window) return
  let passing: HTMLFormElement | null = null
  /** Counts what the reader types, to tell whether anything was since a form was submitted. */
  let typed = 0

  /** Only the server's own yes lets a form go: with any other answer the reader keeps it, and may ask again. */
  const mayPost = async (company: string): Promise<boolean> => {
    for (;;) {
      const response = await write(DRAWN_COMPANY_CHECK, {
        method: 'POST',
        credentials: 'same-origin',
        headers: drawnCompanyHeader(company),
        signal: lifetime,
      }).catch(() => null)
      if (lifetime.aborted) return false
      if (response?.status === 204) return true
      if (response && refusedForCompany(response)) return false
      const text = companyWords()
      const again = await confirmNativeDraft(document, text.unchecked, lifetime, {
        title: text.uncheckedTitle,
        keep: text.stay,
        accept: text.again,
        variant: 'primary',
      })
      if (!again) return false
    }
  }

  /** Nothing is sent a second time from here: the first one may have run. */
  const tellUnread = async (form: HTMLFormElement, status?: number): Promise<void> => {
    const text = companyWords()
    const denied = status === 403
    const reload = await confirmNativeDraft(document, denied ? text.denied : text.unknown, lifetime, {
      title: denied ? text.deniedTitle : text.unknownTitle,
      keep: text.stay,
      accept: text.reload,
      variant: 'primary',
    })
    if (!reload) return
    // Drafts of a page opened since are not the ones this question was about: the browser asks for them.
    if (form.isConnected) releaseDrafts(document)
    window.location.reload()
  }

  /** Sends the form and shows its answer. True when the page is being left for it. */
  const send = async (
    form: HTMLFormElement,
    sent: { action: URL; enctype: string; company: string; data: FormData; typed: number },
  ): Promise<boolean> => {
    let status: number | undefined
    try {
      const { body, headers } = fragmentRequest(sent.data, sent.enctype)
      const restore = keepPlace(form)
      const response = await write(sent.action.href, {
        method: 'POST',
        body: withFormLines(body),
        headers: { ...headers, ...drawnCompanyHeader(sent.company) },
        credentials: 'same-origin',
        signal: lifetime,
      })
      if (refusedForCompany(response) || response.status === 204) return false
      if (response.redirected) {
        // The command ran. A form that did not ask to stay in place gets a new document, as before.
        void response.body?.cancel()
        // The reader went on to another page meanwhile: that one stands, with what is typed there.
        if (!form.isConnected) return false
        // What was typed after the submit was not sent: the drafts hold again and the browser asks.
        if (typed === sent.typed) releaseDrafts(document)
        else document.dispatchEvent(new CustomEvent(SUBMIT_REFUSED))
        window.location.assign(response.url)
        return true
      }
      const disposition = response.headers.get('content-disposition') ?? ''
      if (response.ok && /^\s*attachment/i.test(disposition)) {
        saveFile(await response.blob(), fileName(disposition))
        return false
      }
      if (isFragments(response)) {
        // As above: the page the reader went on to stands.
        if (!form.isConnected) return false
        await navigation.apply(response)
        restore()
        return false
      }
      status = response.status
      void response.body?.cancel()
    } catch {
      if (lifetime.aborted) return false
    }
    void tellUnread(form, status)
    return false
  }

  for (const type of ['input', 'change'])
    window.addEventListener(
      type,
      (event) => {
        if (event.isTrusted) typed++
      },
      { capture: true, signal: lifetime },
    )
  window.addEventListener(
    'submit',
    (event) => {
      if (event.target !== passing) return
      // Everyone heard this submit when the reader made it; only the browser acts on it now.
      event.stopImmediatePropagation()
    },
    { capture: true, signal: lifetime },
  )
  window.addEventListener(
    'submit',
    (event) => {
      const form = event.target
      if (event.defaultPrevented || !(form instanceof HTMLFormElement)) return
      const control = event.submitter
      const chosen = (name: string) => control?.getAttribute(`form${name}`) ?? form.getAttribute(name) ?? ''
      if (chosen('method').toLowerCase() !== 'post') return
      const action = new URL(
        control?.getAttribute('formaction') || form.getAttribute('action') || window.location.href,
        document.baseURI,
      )
      const company = drawnCompany()
      if (!company || action.origin !== window.location.origin || EXEMPT.has(action.pathname)) return
      event.preventDefault()
      if (form.dataset.companyCheck) return
      const enctype = chosen('enctype').toLowerCase()
      const sent = { action, enctype, company, data: new FormData(form, control), typed }
      form.dataset.companyCheck = 'true'
      form.setAttribute('aria-busy', 'true')
      const done = () => {
        delete form.dataset.companyCheck
        form.removeAttribute('aria-busy')
      }
      const target = chosen('target').toLowerCase()
      void mayPost(company).then(async (passes) => {
        const submitter = control?.isConnected ? control : null
        if (passes && form.isConnected && ((target && target !== '_self') || enctype === 'text/plain')) {
          // Its answer opens beside this page, which stays with what was typed.
          done()
          const secure = window.location.protocol === 'https:' ? '; secure' : ''
          document.cookie = `${DRAWN_COMPANY_COOKIE}=${encodeURIComponent(company)}; path=/; max-age=10; samesite=strict${secure}`
          const asSubmitted = ({ formData }: FormDataEvent) => {
            for (const name of new Set(formData.keys())) formData.delete(name)
            for (const [name, value] of sent.data) formData.append(name, value)
          }
          passing = form
          window.addEventListener('formdata', asSubmitted)
          try {
            form.requestSubmit(submitter)
          } finally {
            window.removeEventListener('formdata', asSubmitted)
            passing = null
          }
          return
        }
        if (passes && form.isConnected && (await send(form, sent))) {
          setTimeout(done, LEAVING)
          return
        }
        done()
        document.dispatchEvent(new CustomEvent(SUBMIT_REFUSED))
      })
    },
    { signal: lifetime },
  )
}
