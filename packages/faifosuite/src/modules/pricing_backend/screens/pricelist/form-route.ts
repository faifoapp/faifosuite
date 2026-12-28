import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { adminPage, inLocale } from '../../../backend/screen.ts'
import { crossSite, errorsOf, pathWith, validCreateId } from '../../request.ts'
import { pricelistDetailScreen } from './form-page.tsx'
import type { PricelistItemValues, PricelistValues } from '../shared.ts'
import { pricelistPageRoute } from './page-route.ts'

/** GET is the record page; POST keeps its form actions for clients without the page's script. */
export const pricelistRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method === 'GET') return pricelistPageRoute(ctx)(url, req, params)
    const lists = (await ctx.call('pricing.listPricelists', {}, url, req)) as Array<Record<string, unknown>>
    const row = lists.find((list) => list.id === params.id)
    if (!row) return text('Pricelist not found', { status: 404 })
    let values: PricelistValues = {
      id: String(row.id),
      name: String(row.name),
      currency: String(row.currency),
      sequence: String(row.sequence),
      active: row.active === true,
    }
    let errors: string[] | undefined
    let itemValues: PricelistItemValues = {
      id: randomUUID(),
      appliedOn: '3_global',
      minQuantity: '0',
      base: 'list_price',
      computePrice: 'fixed',
    }
    let itemErrors: string[] | undefined
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      if (form.action === 'save-pricelist') {
        const result = await ctx.call(
          'pricing.savePricelist',
          {
            id: params.id,
            name: form.name ?? '',
            sequence: Number(form.sequence || 16),
            active: form.active === '1',
          },
          url,
          req,
        )
        if ((result as { ok?: boolean }).ok)
          return seeOther(pathWith(url, `/admin/pricing/pricelists/${encodeURIComponent(params.id)}`))
        values = { ...values, ...form, id: params.id, active: form.active === '1' }
        errors = errorsOf(result)
      } else if (form.action === 'add-item') {
        const optional = (name: string) => (form[name] ? { [name]: form[name] } : {})
        const id = validCreateId(form.id) ? form.id : randomUUID()
        const result = await ctx.call(
          'pricing.savePricelistItem',
          {
            id,
            pricelistId: params.id,
            appliedOn: form.appliedOn || '3_global',
            ...optional('categoryId'),
            ...optional('templateId'),
            ...optional('productId'),
            ...optional('uomId'),
            minQuantity: form.minQuantity || '0',
            ...optional('dateStart'),
            ...optional('dateEnd'),
            base: form.base || 'list_price',
            ...optional('basePricelistId'),
            computePrice: form.computePrice || 'fixed',
            fixedPrice: form.fixedPrice || '0',
            percentPrice: form.percentPrice || '0',
            priceDiscount: form.priceDiscount || '0',
            priceRound: form.priceRound || '0',
            priceSurcharge: form.priceSurcharge || '0',
            priceMinMargin: form.priceMinMargin || '0',
            priceMaxMargin: form.priceMaxMargin || '0',
          },
          url,
          req,
        )
        if ((result as { ok?: boolean }).ok)
          return seeOther(pathWith(url, `/admin/pricing/pricelists/${encodeURIComponent(params.id)}`))
        itemValues = { ...form, id }
        itemErrors = errorsOf(result)
      } else return text('invalid action', { status: 400 })
    }
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    const items = (await ctx.call(
      'pricing.listPricelistItems',
      { pricelistId: params.id },
      url,
      req,
    )) as Array<Record<string, unknown>>
    return adminPage(ctx, url, req, {
      title: String(row.name),
      translate: false,
      active: '/admin/pricing/pricelists',
      body: (_, frame) =>
        pricelistDetailScreen(_, frame, {
          action: pathWith(url, `/admin/pricing/pricelists/${encodeURIComponent(params.id)}`),
          cancelHref: inLocale(url, '/admin/pricing/pricelists'),
          values,
          items,
          itemValues,
          errors,
          itemErrors,
        }),
    })
  }
