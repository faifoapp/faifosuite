import { randomUUID } from 'node:crypto'
import { json, type RouteEntry, type ServeContext, text } from '@faifoapp/ketjs'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import type { FormField } from '../../../../ui/form.tsx'
import { fieldData } from '../../../../ui/markup-data.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { seeOther } from '../../../backend/forms.ts'
import { crossSite, type Rejection, type Translator } from '../../route-kit.ts'
import { documentListPage, documentPaths } from '../document-list/routes.ts'
import type { DocumentList, Request } from '../document-list/types.ts'
import { screenGuide } from '../guide.tsx'
import { DOCUMENT_FORM_HEADER, type DocumentFormReply } from './reply.ts'
import type { DocumentFormData } from './view.ts'

/** What the three forms say, besides what their fields already carry. */
const FORM_WORDS = ['form.', 'action.', 'customerInvoice.create.', 'vendorBill.create.', 'payment.create.']

/** A new-document form: empty when opened, with its reasons and what was typed when refused. */
const documentFormPage = (
  ctx: ServeContext,
  url: URL,
  req: Request,
  form: {
    title: string
    view: ClientPageView<DocumentFormData>
    action: string
    cancelHref: string
    fields: (_: Translator) => Promise<FormField[]>
    rejected?: Rejection
  },
) =>
  adminClientPage(ctx, url, req, {
    app: 'accounting',
    title: form.title,
    words: FORM_WORDS.map((prefix) => `account_backend.${prefix}`),
    view: form.view,
    prepare: async (_): Promise<DocumentFormData> => ({
      action: form.action,
      cancelHref: form.cancelHref,
      id: form.rejected?.values.id ?? randomUUID(),
      fields: (await form.fields(_)).map(fieldData),
      ...(form.rejected ? { errors: form.rejected.messages } : {}),
      help: screenGuide(url, _.locale),
    }),
  })

/** How a form's session hears what became of its command. */
const reply = (outcome: { location: string } | { rejected: Rejection }): DocumentFormReply => {
  if ('location' in outcome) return outcome
  const { messages, fields } = outcome.rejected
  const named = Object.entries(fields)
  const said = new Set(Object.values(fields))
  return {
    issues: [
      ...named.map(([field, message]) => ({ field, message })),
      ...messages.filter((message) => !said.has(message)).map((message) => ({ field: null, message })),
    ],
  }
}

type FormOptions = Parameters<typeof documentFormPage>[3]

/**
 * A list's address and that of its new-document form. Only whoever may create the document reaches the
 * form or its command. A form that runs its session hears the outcome as JSON; a native one is redirected
 * or drawn again with its reasons. The list's own address still takes the POST it used to.
 */
export const documentCreateRoutes = (
  list: DocumentList,
  form: {
    vendorBill?: boolean
    /** Runs the command. A request that is not this form's is answered at once. */
    submit: (
      ctx: ServeContext,
      url: URL,
      req: Request,
    ) => Promise<{ location: string } | { rejected: Rejection } | { invalid: string }>
    page: (
      ctx: ServeContext,
      url: URL,
      req: Request,
      rejected?: Rejection,
    ) => Promise<Pick<FormOptions, 'title' | 'view' | 'fields'>>
  },
): { list: RouteEntry; create: RouteEntry } => {
  const paths = documentPaths(list)
  const entry =
    (creating: boolean): RouteEntry =>
    (ctx) =>
    async (url, req) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
      if (req.method === 'GET' && !creating) return documentListPage(ctx, url, req, list, form.vendorBill)
      if (req.method === 'POST' && crossSite(req)) return text('Forbidden', { status: 403 })
      if (!(await ctx.allows(list.create, url, req))) return text('Forbidden', { status: 403 })
      let rejected: Rejection | undefined
      if (req.method === 'POST') {
        const outcome = await form.submit(ctx, url, req)
        if ('invalid' in outcome) return text(outcome.invalid, { status: 400 })
        if (req.headers[DOCUMENT_FORM_HEADER]) return json(reply(outcome))
        if ('location' in outcome) return seeOther(outcome.location)
        rejected = outcome.rejected
      }
      const back = creating ? paths.returnTo(url) : paths.list(url)
      return documentFormPage(ctx, url, req, {
        ...(await form.page(ctx, url, req, rejected)),
        action: creating ? paths.form(url, back) : back,
        cancelHref: back,
        rejected,
      })
    }
  return { list: entry(false), create: entry(true) }
}
