import { text, type RouteEntry, type Translator } from '@faifoapp/ketjs'
import type { TableSelection } from '../../../../ui/index.ts'
import { readForm } from '../../../backend/forms.ts'
import { adminPage } from '../../../backend/screen.ts'
import { saleRecordBack, saleScopeQuery } from '../../record/routes.ts'
import { ORDERS_PATH } from '../orders/paths.ts'
import { QUOTATIONS_PATH, QUOTATION_STATES } from '../quotations/paths.ts'
import { printReportOf } from '../quotations/print.ts'
import { crossSite } from '../order/guard.ts'
import { printSelectionScreen } from './page.tsx'

export const SALE_BULK_PRINT_PATH = '/admin/sales/print-selection'

export function salePrintSelection(
  _: Translator,
  url: URL,
  marker: string,
  report: { id: string } | undefined,
): TableSelection | null {
  if (!report) return null
  return {
    formId: marker + '-selection',
    action: SALE_BULK_PRINT_PATH + saleScopeQuery(url),
    hidden: { returnTo: url.pathname + url.search, report: report.id },
    presentation: 'bar',
    actions: [{ id: 'print', label: _('sale_backend.order.printSelection') }],
  }
}

export const salePrintSelectionRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'POST') return text('POST', { status: 405 })
  if (
    crossSite(req) ||
    !(await ctx.allows('sale.getOrder', url, req)) ||
    !(await ctx.allows('sale.listOrders', url, req))
  )
    return text('Forbidden', { status: 403 })
  const form = await readForm(req)
  const { report } = form
  if (form.action !== 'print' || (report !== 'sale.quotation' && report !== 'sale.salesOrder'))
    return text('Unknown action', { status: 400 })
  if (!(await printReportOf(ctx, url, req, report))) return text('Forbidden', { status: 403 })
  const ids = Object.keys(form).flatMap((key) =>
    key.startsWith('selected.') && key.length > 9 ? [key.slice(9)] : [],
  )
  if (!ids.length || ids.length > 100) return text('Invalid selection', { status: 400 })
  const documents = await Promise.all(
    ids.map(
      (id) => ctx.call('sale.getOrder', { id }, url, req) as Promise<{ name: string; state: string } | null>,
    ),
  )
  const accepts = (state: string) =>
    report === 'sale.salesOrder'
      ? state === 'sale'
      : QUOTATION_STATES.some((candidate) => candidate === state)
  if (documents.some((document) => !document || !accepts(document.state)))
    return text('Not found', { status: 404 })
  const backUrl = new URL(url)
  backUrl.searchParams.set('returnTo', form.returnTo ?? '')
  const back = saleRecordBack(backUrl, report === 'sale.salesOrder' ? ORDERS_PATH : QUOTATIONS_PATH)
  const reports = documents.map((document, index) => ({
    name: document!.name,
    href: `/reports/${encodeURIComponent(report)}/${encodeURIComponent(ids[index]!)}${saleScopeQuery(url)}`,
  }))
  return adminPage(ctx, url, req, {
    title: 'sale_backend.order.printSelection',
    body: (_, frame) => printSelectionScreen(_, frame, back, reports),
  })
}
