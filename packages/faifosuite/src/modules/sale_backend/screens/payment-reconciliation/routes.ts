import { text, type Route, type Row, type ServeContext } from '@faifoapp/ketjs'
import { formRefusal, readForm, seeOther } from '../../../backend/forms.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { PAYMENT_METHODS } from '../payment-methods/paths.ts'
import { paymentReasonForm } from '../order-payments/form.ts'
import { paymentDecisionPage } from './decision/page.tsx'
import { paymentQueuePage, PAGE_SIZE } from './queue/page.tsx'
import type { QueueData } from './types.ts'
import { queuePath, RECONCILIATION_PATH } from './paths.ts'

const validDay = (value: string | null) =>
  value &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value
    ? value
    : undefined

const queue =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('sale.listPaymentsToReconcile', url, req)))
      return text('Forbidden', { status: 403 })
    const method = url.searchParams.get('method') ?? ''
    const offset = Number(url.searchParams.get('offset'))
    const filter = {
      method: (PAYMENT_METHODS as readonly string[]).includes(method) ? method : undefined,
      from: validDay(url.searchParams.get('from')),
      to: validDay(url.searchParams.get('to')),
      offset: Number.isSafeInteger(offset) ? Math.max(0, offset) : 0,
    }
    const [reconcile, reject] = await Promise.all([
      ctx.allows('sale.reconcileOrderPayment', url, req),
      ctx.allows('sale.rejectOrderPayment', url, req),
    ])
    let data: QueueData | null
    try {
      data = (await ctx.call(
        'sale.listPaymentsToReconcile',
        { ...filter, limit: PAGE_SIZE },
        url,
        req,
      )) as QueueData
    } catch {
      data = null
    }
    return adminClientPage(ctx, url, req, {
      title: 'sale_backend.orderPayments.reconcileTitle',
      view: paymentQueuePage,
      prepare: () => ({ href: url.href, filters: filter, data, action: { reconcile, reject } }),
    })
  }

const decision =
  (action: 'reconcile' | 'reject') =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (!['GET', 'POST'].includes(req.method ?? '')) return text('GET or POST', { status: 405 })
    const fn = action === 'reject' ? 'sale.rejectOrderPayment' : 'sale.reconcileOrderPayment'
    if (!(await ctx.allows('sale.listPaymentsToReconcile', url, req)) || !(await ctx.allows(fn, url, req)))
      return text('Forbidden', { status: 403 })
    const _ = ctx.translate(ctx.localeOf(url, req))
    const refusal = formRefusal(_)
    let reason = ''
    let reasonError: string | undefined
    if (req.method === 'POST') {
      try {
        if (req.headers.origin && new URL(String(req.headers.origin)).host !== req.headers.host)
          return text('Forbidden', { status: 403 })
      } catch {
        return text('Forbidden', { status: 403 })
      }
      const values = await readForm(req)
      reason = values.reason ?? ''
      if (action !== 'reject' || refusal.check(paymentReasonForm, values)) {
        const result = (await ctx.call(
          fn,
          { id: params.id, ...(action === 'reject' ? { reason } : {}) },
          url,
          req,
        )) as Row
        if (result.ok === true) return seeOther(queuePath(url))
        const issues = (result.errors as Row[] | undefined) ?? []
        const say = (issue: Row) => _(String(issue.messageKey ?? issue.code ?? issue.message))
        const issue = issues.find((issue) => issue.field === 'reason')
        if (issue) reasonError = say(issue)
        refusal.add(issues.map(say))
      }
    }
    return adminClientPage(ctx, url, req, {
      title: `sale_backend.orderPayments.${action}`,
      status: refusal.refused() ? 422 : undefined,
      view: paymentDecisionPage,
      prepare: () => ({
        href: url.href,
        action,
        reason,
        errors: refusal.sentences(),
        reasonError: refusal.error('reason') ?? reasonError,
      }),
    })
  }

export const paymentReconciliationRoutes = {
  [RECONCILIATION_PATH]: queue,
  [`${RECONCILIATION_PATH}/{id}/reconcile`]: decision('reconcile'),
  [`${RECONCILIATION_PATH}/{id}/reject`]: decision('reject'),
}
