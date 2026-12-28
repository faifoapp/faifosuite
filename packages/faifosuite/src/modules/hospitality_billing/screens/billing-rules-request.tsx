import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { readForm } from '../../backend/forms.ts'
import { ruleResultRedirect, type Called } from './billing-request-shared.ts'
import { billingRuleCollectionRequest } from './collection-request.tsx'

export const billingRequestBillingRulesRequest: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'GET') {
      const record =
        url.searchParams.get('rule') ||
        url.searchParams.get('edit') ||
        (url.searchParams.has('create') ? 'new' : null)
      if (record && !url.searchParams.has('record'))
        url.searchParams.set('record', `hospitality.billingRule:${record}`)
      for (const key of ['rule', 'edit', 'create']) url.searchParams.delete(key)
      return billingRuleCollectionRequest(ctx)(url, req, {})
    }
    if (req.method === 'POST') {
      const form = await readForm(req)
      if (form.operation !== 'save-rule') return text('unknown action', { status: 400 })
      const result = (await ctx.call(
        'hospitality_billing.saveChargeRule',
        {
          chargeType: form.chargeType ?? '',
          taxId: form.taxId || undefined,
          taxExempt: !form.taxId,
          taxExemptReason: form.taxExemptReason || undefined,
          expectedVersion: form.expectedVersion ? Number(form.expectedVersion) : undefined,
          requestKey: form.requestKey || undefined,
          incomeAccountId: form.incomeAccountId || undefined,
          taxAccountId: form.taxAccountId || undefined,
        },
        url,
        req,
      )) as Called
      return ruleResultRedirect(url, Boolean(result.ok), {
        chargeType: form.chargeType,
        taxId: form.taxId,
        incomeAccountId: form.incomeAccountId,
        taxAccountId: form.taxAccountId,
      })
    }
    return text('GET or POST', { status: 405 })
  }
