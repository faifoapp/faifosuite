import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Row, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { formRefusal, readForm, seeOther } from '../../../backend/forms.ts'
import type { Req } from '../../../backend/screen.ts'
import { orderpointFormSchema } from '../../../stock/operation-forms.ts'
import { loadStockConfigurationContext } from '../configuration/context.ts'
import { markupOf } from '../page-route.ts'
import type { RecordPageData } from '../page-view.tsx'
import { stockRecordBack } from '../../record-navigation.ts'
import { REPLENISHMENT_PATH } from '../replenishment/shared.ts'
import { replenishmentRulePageView } from './page.tsx'
import { inScope } from '../../../../ui/scope.ts'

/** A rule's page. A refused form comes back with what was typed, as the island's first `envelope`. */
export const rulePage = (
  ctx: ServeContext,
  url: URL,
  req: Req,
  id: string,
  { envelope, status }: { envelope?: unknown; status?: number } = {},
) =>
  adminClientPage<RecordPageData>(ctx, url, req, {
    title: 'stock_backend.replenishment.title',
    ...(status ? { status } : {}),
    words: ['stock_backend.replenishment.'],
    view: replenishmentRulePageView,
    prepare: async (_) => {
      const title = _('stock_backend.replenishment.title')
      const island = await ctx.joint(url, req, 'stock_backend:replenishment.page', {
        id,
        ...(envelope ? { envelope } : {}),
        title,
        loading: _('backend.relation.loading'),
        back: stockRecordBack(url, REPLENISHMENT_PATH),
        width: 'wide',
      })
      return { title, island: markupOf(island) }
    },
  })

/** Answer the rule form sent natively: the list again, or the form with what was refused. */
export const createOrderpoint = async (ctx: ServeContext, url: URL, req: Req) => {
  if (req.headers['sec-fetch-site'] === 'cross-site') return text('Forbidden', { status: 403 })
  const form = await readForm(req)
  if (!(await ctx.allows('stock.saveOrderpoint', url, req))) return text('Forbidden', { status: 403 })
  const _ = ctx.translate(ctx.localeOf(url, req))
  const refusal = formRefusal(_)
  const normalized = refusal.check(orderpointFormSchema, form)
  const result = normalized
    ? ((await ctx.call(
        'stock.saveOrderpoint',
        {
          id: randomUUID(),
          productId: form.productId ?? '',
          warehouseId: form.warehouseId ?? '',
          locationId: form.locationId ?? '',
          trigger: form.trigger || 'auto',
          minQuantity: form.minQuantity || '0',
          maxQuantity: form.maxQuantity || '0',
          replenishmentUomId: form.replenishmentUomId || null,
          routeId: form.routeId || null,
          ...(form.source
            ? {
                source: form.source,
                vendorId: form.vendorId || null,
                leadDays: form.leadDays ? Number(form.leadDays) : null,
              }
            : {}),
        },
        url,
        req,
      )) as Row)
    : { ok: false }
  if (result.ok) return seeOther(inScope(url, REPLENISHMENT_PATH))
  const loaded = await loadStockConfigurationContext(ctx, url, req, { kind: 'replenishment', id: 'new' })
  if (!('data' in loaded)) return loaded
  const fieldErrors: Record<string, string> = {}
  for (const key of Object.keys(orderpointFormSchema.fields)) {
    const message = refusal.error(key)
    if (message) fieldErrors[key] = message
  }
  const sentences = refusal.sentences()
  for (const issue of (result.errors ?? []) as Row[]) {
    const message = issue.messageKey ? _(String(issue.messageKey)) : String(issue.message ?? issue.code ?? '')
    if (issue.field) fieldErrors[String(issue.field)] = message
    else sentences.push(message)
  }
  const envelope = { ...loaded, data: { ...loaded.data, record: form, fieldErrors, refusal: sentences } }
  return rulePage(ctx, url, req, 'new', { envelope, status: 422 })
}
