// The customer invoice page, from data alone: the server draws the document with it and the client
// draws the same page in a warm shell.

import type { Translator } from '@faifoapp/ketjs'
import { ActionGroup, Link, LinkButton, Notice } from 'faifo-design'
import { iconArrowUpRight } from 'faifo-design/icons'
import type { Frame } from '../../../../ui/page-kit.ts'
import type { CustomerInvoice } from '../../../sale/invoice/invoice-read.ts'
import { actionsFor } from './einvoice.ts'
import type { ElectronicInvoice } from './einvoice.ts'
import { electronicInvoiceDialog, electronicInvoicePanel } from './components/einvoice.tsx'
import { invoiceView } from './components/view.tsx'
import { copyScope } from '../../../../ui/scope.ts'
import { labelFor } from './labels.ts'
import { sendDialog } from './components/send-dialog.tsx'

export const INVOICE_ROUTE = '/admin/sales/invoices/{id}'
const OUTCOMES = ['sendQueued', 'sent', 'sendFailed', 'draftQueued', 'issueQueued']

export type InvoiceDialog = 'send' | 'draft' | 'issue'

export type InvoicePageProps = {
  href: string
  invoice: CustomerInvoice
  /** The invoice's electronic record, when the reader may see it. */
  electronic: ElectronicInvoice | null
  /** Whether this deployment issues electronic invoices at all. */
  einvoicing: boolean
  may: { send: boolean; print: boolean; accounting: boolean; draft: boolean; issue: boolean }
  /** The dialog the address opens, once the route has checked it. */
  dialog: InvoiceDialog | null
  error?: string
}

/** The addresses of one invoice page, each keeping the language, company and branch. */
export const invoiceLinks = (url: URL) => {
  const withScope = (path: string, values: Record<string, string> = {}) => {
    const query = copyScope(url, new URL(url.origin)).searchParams
    for (const [key, value] of Object.entries(values)) query.set(key, value)
    return query.size ? `${path}?${query}` : path
  }
  const payments = url.searchParams.get('section') === 'payments'
  const invoiceHref = (values: Record<string, string> = {}) =>
    withScope(url.pathname, { ...(payments ? { section: 'payments' } : {}), ...values })
  return { payments, withScope, invoiceHref }
}

export function invoicePageView(_: Translator, frame: Frame, props: InvoicePageProps) {
  const { invoice, electronic, may, dialog, error } = props
  const url = new URL(props.href)
  const { payments, withScope, invoiceHref } = invoiceLinks(url)
  const label = labelFor(_)
  const dialogHref = (name: InvoiceDialog) => invoiceHref({ dialog: name })
  const close = invoiceHref()
  const confirmed = dialog === 'draft' || dialog === 'issue' ? dialog : null
  const confirmable = confirmed && electronic?.ok && actionsFor(electronic)[confirmed]
  const encodedId = encodeURIComponent(invoice.id)
  const result = url.searchParams.get('result')
  const notice =
    result && OUTCOMES.includes(result) ? (
      <Notice
        tone={result === 'sendFailed' ? 'danger' : 'info'}
        title={label('actionOutcome')}
        message={label(result)}
      />
    ) : error && dialog !== 'send' && !confirmable ? (
      <Notice tone="danger" title={label('commandFailed')} message={error} />
    ) : null
  return invoiceView(_, frame, invoice, {
    payments,
    href: (section) => withScope(url.pathname, { section }),
    orderHref: (orderId) => withScope(`/admin/sales/orders/${encodeURIComponent(orderId)}`),
    actions: ActionGroup({
      actions: [
        may.send ? (
          <LinkButton label={label('send')} href={dialogHref('send')} icon={iconArrowUpRight} />
        ) : null,
        may.print ? (
          <Link
            label={label('print')}
            target="_blank"
            href={withScope(`/reports/sale.customerInvoice/${encodedId}`)}
          />
        ) : null,
        may.accounting ? (
          <LinkButton
            label={label('accounting')}
            href={withScope(`/admin/accounting/customer-invoices/${encodedId}`)}
            variant="tertiary"
          />
        ) : null,
      ].filter(Boolean),
    }),
    aside: props.einvoicing ? electronicInvoicePanel(_, electronic, may, dialogHref) : null,
    notice,
    dialog:
      dialog === 'send'
        ? sendDialog(_, invoice, dialogHref('send'), close, error)
        : confirmed && electronic?.ok && confirmable
          ? electronicInvoiceDialog(_, invoice, electronic, {
              command: confirmed,
              action: dialogHref(confirmed),
              close,
              operator: frame.viewer?.name ?? '',
              error,
            })
          : null,
  })
}
