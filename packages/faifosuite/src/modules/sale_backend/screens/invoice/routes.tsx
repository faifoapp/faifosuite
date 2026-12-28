import { text } from '@faifoapp/ketjs'
import type { RouteEntry, Translator } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { mayCall } from '../../../backend/optional-read.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import type { CustomerInvoice } from '../../../sale/invoice/invoice-read.ts'
import { actionsFor, electronicInvoiceCommands, invoiceCommandError } from './einvoice.ts'
import type { ElectronicInvoice } from './einvoice.ts'
import { invoiceLinks, invoicePageView, type InvoiceDialog } from './page.tsx'

const sendInvoice = 'sale.sendCustomerInvoice'
const readElectronicInvoice = 'ketviet_einvoice.getIssueDraft'
const labelFor = (_: Translator) => (key: string) => _(`sale_backend.invoice.${key}`)

type Outcome = { ok: true; state: string } | { ok: false; code?: string; errors?: Array<{ code: string }> }

export const invoiceRoute: RouteEntry =
  (ctx) =>
  async (url, req, { id }) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('Method not allowed', { status: 405 })
    const live = await ctx.live(req)
    const allowed = mayCall(ctx, live, url, req)
    if (!(await allowed('sale.getCustomerInvoice'))) return text('Forbidden', { status: 403 })
    const invoice = (await ctx.call('sale.getCustomerInvoice', { id }, url, req)) as CustomerInvoice | null
    if (!invoice) return text('Invoice not found', { status: 404 })

    const [accounting, print, send, electronicRead, draft, issue] = await Promise.all([
      allowed('account.getMove'),
      allowed('sale.getCustomerInvoiceReport'),
      allowed(sendInvoice),
      allowed(readElectronicInvoice),
      allowed(electronicInvoiceCommands.draft),
      allowed(electronicInvoiceCommands.issue),
    ])
    const electronic =
      electronicRead && invoice.state === 'posted'
        ? ((await ctx.call(readElectronicInvoice, { moveId: invoice.id }, url, req)) as ElectronicInvoice)
        : null
    const available = actionsFor(electronic)
    const command = url.searchParams.get('dialog')
    const { invoiceHref } = invoiceLinks(url)
    const canSend = send && Boolean(live.models['mail_transport.Template']) && invoice.state === 'posted'
    const confirmed = command === 'draft' && draft ? 'draft' : command === 'issue' && issue ? 'issue' : null
    const showSend = command === 'send' && canSend
    const _ = ctx.translate(ctx.localeOf(url, req))
    const label = labelFor(_)
    const dialog: InvoiceDialog | null = showSend ? 'send' : confirmed
    let error: string | undefined

    if (req.method === 'POST') {
      if (!confirmed && !showSend) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      if (form.invoiceRevision !== String(invoice.revision)) error = label('revisionChanged')
      else if (confirmed === 'issue' && form.ack !== '1') error = label('ackRequired')
      else if (
        confirmed &&
        (!electronic?.ok || !available[confirmed] || form.revision !== String(electronic.revision))
      )
        error = label('revisionChanged')
      else {
        const outcome = showSend
          ? ((await ctx.call(
              sendInvoice,
              { id: invoice.id, revision: invoice.revision, locale: _.locale },
              url,
              req,
            )) as Outcome)
          : ((await ctx.call(
              electronicInvoiceCommands[confirmed!],
              {
                moveId: invoice.id,
                revision: Number(form.revision),
                ...(confirmed === 'issue' ? { adjustment: 'original' } : {}),
              },
              url,
              req,
            )) as Outcome)
        if (outcome.ok) {
          const result = showSend
            ? outcome.state === 'sent'
              ? 'sent'
              : ['failed', 'cancelled'].includes(outcome.state)
                ? 'sendFailed'
                : 'sendQueued'
            : confirmed === 'draft'
              ? 'draftQueued'
              : 'issueQueued'
          return seeOther(invoiceHref({ result }))
        }
        error = showSend
          ? label(outcome.code ?? 'commandFailed')
          : invoiceCommandError(_, outcome.errors?.[0]?.code ?? '')
      }
    }
    return adminClientPage(ctx, url, req, {
      title: invoice.name,
      translate: false,
      active: '/admin/sales/orders',
      status: error ? 422 : undefined,
      words: ['sale_backend.', 'ketviet_einvoice.'],
      view: invoicePageView,
      prepare: () => ({
        href: url.href,
        invoice,
        electronic,
        einvoicing: Boolean(live.functions[readElectronicInvoice]),
        may: {
          send: canSend,
          print: print && Boolean(live.reports['sale.customerInvoice']),
          accounting: accounting && Boolean(live.routes['/admin/accounting/customer-invoices/{id}']),
          draft,
          issue,
        },
        dialog,
        error,
      }),
    })
  }
