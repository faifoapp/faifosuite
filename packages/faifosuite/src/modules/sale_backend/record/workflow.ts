import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Row } from '@faifoapp/ketjs'
import type { FormSchema, FormValues } from '@faifoapp/ketjs-view'
import { formRefusal, formRefusalIssues, readForm } from '../../backend/forms.ts'
import { depositAmountForm, depositPercentForm, orderCreateForm } from '../screens/order/form.ts'

type ClosedHandler = (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  form: Record<string, string>,
) => Promise<ReturnType<typeof json>>

const closedCommand =
  <Values extends FormValues>(fn: string, schema: FormSchema<Values>): ClosedHandler =>
  async (ctx, url, req, form) => {
    if (!(await ctx.allows(fn, url, req))) return text('Forbidden', { status: 403 })
    const refusal = formRefusal(ctx.translate(ctx.localeOf(url, req)))
    const values = refusal.check(schema, form)
    if (!values) return json({ ok: false, errors: formRefusalIssues(refusal, schema) }, { status: 422 })
    const key = req.headers['idempotency-key']
    const idempotencyKey = typeof key === 'string' ? key : null
    const options = idempotencyKey
      ? {
          idempotencyKey,
          idempotencyNamespace: `fn:http:${(await ctx.scopeOf(url, req)).company ?? 'none'}:${(await ctx.requestIdentityOf(url, req))?.userId ?? 'anonymous'}`,
        }
      : undefined
    return json({ ok: true, value: await ctx.call(fn, values, url, req, options) })
  }

const closedCommands = new Map([
  ['create', closedCommand('sale.createOrder', orderCreateForm)],
  ['deposit-percent', closedCommand('sale.collectDeposit', depositPercentForm)],
  ['deposit-amount', closedCommand('sale.collectDeposit', depositAmountForm)],
])

export const orderWorkflowFunction = async (
  ctx: ServeContext,
  req: Parameters<Route>[1],
  action: 'confirmOrder' | 'cancelOrder',
) => {
  const functions = (await ctx.live(req)).functions
  // The Commerce factory owns the ledger in the native Sale transaction and
  // retains Sale's narrower confirm/cancel grants.
  if (functions[`sale.${action}`]?.effects?.includes('read:loyalty.Application')) return `sale.${action}`
  return functions[`loyalty_sale.${action}`] ? `loyalty_sale.${action}` : `sale.${action}`
}

/** Preserve the deployment's loyalty composition on both native record presentations. */
export const saleOrderCommand =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (req.headers.origin) {
      try {
        if (new URL(String(req.headers.origin)).host !== String(req.headers.host))
          return text('Forbidden', { status: 403 })
      } catch {
        return text('Forbidden', { status: 403 })
      }
    }
    const form = await readForm(req)
    const name = url.searchParams.get('form')
    if (name !== null) {
      const handle = closedCommands.get(name)
      return handle ? handle(ctx, url, req, form) : text('Unknown command', { status: 400 })
    }
    if (form.command !== 'confirmOrder' && form.command !== 'cancelOrder')
      return text('Unknown command', { status: 400 })
    const fn = await orderWorkflowFunction(ctx, req, form.command)
    if (!(await ctx.allows(fn, url, req))) return text('Forbidden', { status: 403 })
    const input = {
      id: form.id,
      ...(form.expectedRevision ? { expectedRevision: Number(form.expectedRevision) } : {}),
    }
    const value = (await ctx.call(fn, input, url, req)) as Row
    if (value.ok === false && Array.isArray(value.errors))
      value.errors = value.errors.map((error: Row) =>
        error.field === 'expectedRevision' && error.message === 'sales order changed'
          ? { field: error.field, code: 'sale.error.orderChanged' }
          : error,
      )
    return json({ ok: true, value })
  }
