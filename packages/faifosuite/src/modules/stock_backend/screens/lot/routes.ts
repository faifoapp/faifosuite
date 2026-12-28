import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { errorsOf, readForm, seeOther } from '../../../backend/forms.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { stockRecordBack, stockRecordHref } from '../../record-navigation.ts'
import { LOTS_PATH } from '../lots/paths.ts'
import { crossSite, recordPage } from '../page-route.ts'
import { lotPageView } from './page.tsx'

const lot =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    const lang = ctx.localeOf(url, req)
    const _ = ctx.translate(lang)
    const back = stockRecordBack(url, LOTS_PATH)
    const lots = (await ctx.call('stock.listLots', {}, url, req)) as AnyRow[]
    let current = lots.find((row) => String(row.id) === params.id)
    if (!current) return text(_('stock_backend.lot.error.notFound'), { status: 404 })
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const partial = req.headers['x-ket-partial'] === 'stock-lot'
      const here = stockRecordHref(new URL(back, url), LOTS_PATH, params.id, url.searchParams.has('returnTo'))
      const form = await readForm(req)
      const values = {
        productId: form.productId ?? '',
        name: form.name ?? '',
        ref: form.ref || null,
        note: form.note || null,
      }
      const result = await ctx.call('stock.saveLot', { id: params.id, ...values }, url, req)
      if (!(result as { ok?: boolean }).ok) {
        if (partial)
          return json(
            { ok: false, message: _('stock_backend.error.invalid'), errors: errorsOf(result) },
            { status: 422 },
          )
        return seeOther(`${here}${here.includes('?') ? '&' : '?'}invalid=1`)
      }
      if (!partial) return seeOther(here)
      current = { ...current, ...values }
    }
    return recordPage(
      ctx,
      url,
      req,
      lotPageView,
      { words: ['stock_backend.lot.'], active: LOTS_PATH },
      {
        title: String(current.name),
        joint: 'stock_backend:lot.page',
        props: { id: params.id, back, width: 'wide' },
        after: {
          joint: 'stock_backend:lot.collaboration',
          props: { resModel: 'stock.Lot', resId: params.id, lang },
        },
      },
    )
  }

export const lotRoutes = { [`${LOTS_PATH}/{id}`]: lot }
