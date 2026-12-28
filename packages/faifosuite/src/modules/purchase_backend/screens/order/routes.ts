import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { optional } from '../../../backend/screen.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { purchaseOrderBack, purchaseOrderHref } from '../../order-navigation.ts'
import { crossSite, redirect } from '../../request.ts'
import { createPurchaseOrder } from './create.ts'
import { purchaseOrderPageRoute } from './page-route.ts'

/** The request for quotation being written; the native form posts back here. */
export const newRfqRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      if (!(await ctx.allows('purchase.createOrder', url, req))) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      const result = (await createPurchaseOrder(ctx, url, req, form)) as AnyRow
      const back = purchaseOrderBack(url, 'rfqs')
      return redirect(
        result,
        purchaseOrderHref(url, 'rfqs', String(result.id), back),
        purchaseOrderHref(url, 'rfqs', 'new', back),
      )
    }
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    return purchaseOrderPageRoute(ctx, url, req, 'new')
  }

/** One request or order: GET is its page, POST its form actions for clients without the page's script. */
export const orderRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const path = `${url.pathname}${url.search}`
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      let result: unknown
      if (form.action === 'send') result = await ctx.call('purchase.sendRfq', { id: params.id }, url, req)
      else if (form.action === 'confirm')
        result = await ctx.call('purchase.confirmOrder', { id: params.id }, url, req)
      else if (form.action === 'request-approval')
        result = await ctx.call('purchase.confirmOrder', { id: params.id, requiresApproval: true }, url, req)
      else if (form.action === 'approve')
        result = await ctx.call('purchase.approveOrder', { id: params.id }, url, req)
      else if (form.action === 'final-approve')
        result = await ctx.call('purchase.finalApproveOrder', { id: params.id }, url, req)
      else if (form.action === 'reset')
        result = await ctx.call('purchase.resetToDraft', { id: params.id }, url, req)
      else if (form.action === 'sync')
        result = await ctx.call('purchase.syncReceipts', { id: params.id }, url, req)
      else if (form.action === 'lock' || form.action === 'unlock')
        result = await ctx.call(
          'purchase.lockOrder',
          { id: params.id, locked: form.action === 'lock' },
          url,
          req,
        )
      else if (form.action === 'cancel')
        result = await ctx.call('purchase.cancelOrder', { id: params.id }, url, req)
      else if (form.action === 'bill')
        result = await ctx.call(
          'purchase.createVendorBill',
          {
            id: randomUUID(),
            orderId: params.id,
            journalId: form.journalId ?? '',
            expenseAccountId: form.expenseAccountId ?? '',
            payableAccountId: form.payableAccountId ?? '',
            ...optional(form, 'taxAccountId'),
            ...optional(form, 'invoiceDate'),
          },
          url,
          req,
        )
      else return text('unknown action', { status: 400 })
      if ((result as AnyRow).ok && (result as AnyRow).state === 'purchase')
        return seeOther(`/admin/purchase/orders/${params.id}${url.search}`)
      return redirect(result, path)
    }
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    return purchaseOrderPageRoute(ctx, url, req, params.id)
  }
