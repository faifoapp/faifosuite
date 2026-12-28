import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../backend/forms.ts'
import { adminPage, inLocale } from '../backend/screen.ts'
import type { Req } from '../backend/screen.ts'
import { recordScreen, type SellingData, type SellingForm, listScreen } from './screens.tsx'

export const SELLING_PATH = '/admin/website/selling'

type Result = { ok?: boolean; errors?: Array<{ messageKey?: string; message?: string }> }

const crossSite = (req: Req): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

const read = async (ctx: ServeContext, url: URL, req: Req) =>
  (await ctx.call('website_retail.sellingSettings', {}, url, req)) as SellingData

const list =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const data = await read(ctx, url, req)
    return adminPage(ctx, url, req, {
      title: 'website_retail_backend.title',
      active: SELLING_PATH,
      body: (_, frame) =>
        listScreen(_, frame, data, (siteId) =>
          inLocale(url, `${SELLING_PATH}/${encodeURIComponent(siteId)}`),
        ),
    })
  }

const record =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    const path = `${SELLING_PATH}/${encodeURIComponent(params.site!)}`
    let data = await read(ctx, url, req)
    let typed: SellingForm | null = null
    let errors: string[] = []
    let status = 200
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      const site = data.sites.find((row) => row.siteId === params.site)
      if (!site) return text('Not found', { status: 404 })
      typed = {
        pricelistId: form.pricelistId ?? '',
        warehouseId: form.warehouseId ?? '',
        defaultUomId: form.defaultUomId ?? '',
        orderPolicy: form.orderPolicy ?? '',
        active: form.active === '1',
        chatPrices: form.chatPrices === '1',
      }
      const result = (await ctx.call(
        'website_retail.saveStoreSettings',
        {
          id: site.settings?.id ?? randomUUID(),
          siteId: site.siteId,
          ...typed,
          pricelistId: typed.pricelistId || null,
          expectedVersion: form.expectedVersion ?? '',
        },
        url,
        req,
      )) as Result
      if (result.ok) return seeOther(inLocale(url, `${path}?saved=1`))
      const _ = ctx.translate(ctx.localeOf(url, req))
      errors = (result.errors ?? []).map((error) => _(String(error.messageKey ?? error.message)))
      status = 422
      // Someone else saved in between: show what is stored now, not what was typed over it.
      if (form.expectedVersion !== site.version) {
        typed = null
        status = 409
      }
      data = await read(ctx, url, req)
    }
    const site = data.sites.find((row) => row.siteId === params.site)
    const _ = ctx.translate(ctx.localeOf(url, req))
    if (!site) return text(_('website_retail_backend.notFound'), { status: 404 })
    return adminPage(ctx, url, req, {
      title: 'website_retail_backend.title',
      active: SELLING_PATH,
      status,
      documentTitle: () => `${site.name} · ${_('website_retail_backend.title')}`,
      body: (_, frame) =>
        recordScreen(_, frame, {
          data,
          site,
          typed,
          errors,
          saved: req.method === 'GET' && url.searchParams.get('saved') === '1',
          action: inLocale(url, path),
          back: inLocale(url, SELLING_PATH),
        }),
    })
  }

export const routes: Record<string, RouteEntry> = {
  [SELLING_PATH]: list,
  [`${SELLING_PATH}/{site}`]: record,
}
