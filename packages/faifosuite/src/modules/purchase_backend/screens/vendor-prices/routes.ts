import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import { RECORD_NEW_ID, RECORD_PARAM, readRecordModalTarget } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import { choices } from '../../../backend/screen.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { templateRelationControl } from '../../../product_backend/relation-control.ts'
import { crossSite, redirect } from '../../request.ts'
import { vendorPricelistListSearch } from '../../search.ts'
import { vendorPriceCollection, vendorPriceHref, vendorPricePath } from '../../vendor-price-navigation.ts'
import { PURCHASE_WORDS } from '../../words.ts'
import { purchaseSetup } from '../setup.ts'
import { vendorPricelistPageRoute } from '../vendor-price/page-route.ts'
import { vendorPriceListProps, vendorPriceSearchOptions } from './props.ts'
import { saveSupplierInfo } from './save.ts'
import { vendorPricesPageView } from './shell.tsx'

type Req = Parameters<Route>[1]

/** `?policy=1` opens the billing policy form over the list; closing it drops only that. */
const policyHref = (url: URL, open: boolean) => {
  const target = new URL(url)
  if (open) target.searchParams.set('policy', '1')
  else target.searchParams.delete('policy')
  target.searchParams.delete('invalid')
  return `${target.pathname}${target.search}`
}

/** The product picker is the relation joint's markup: it searches the catalogue as this viewer. */
const policyForm = async (ctx: ServeContext, url: URL, req: Req, _: Translator) => {
  const templates = await optionalRead<AnyRow[]>(ctx, 'product.listTemplates', {}, url, req, [])
  const options = choices(templates.filter((row) => row.purchaseOk))
  const control = await templateRelationControl(ctx, url, req, _, {
    id: 'purchase-policy-template',
    name: 'templateId',
    label: _('purchase_backend.field.template'),
    templates: options,
    required: true,
  })
  return {
    action: policyHref(url, true),
    closeHref: policyHref(url, false),
    templates: options,
    control: renderToString(html`${control}`),
  }
}

const savePolicy = async (ctx: ServeContext, url: URL, req: Req, form: Record<string, string>) =>
  redirect(
    await ctx.call(
      'purchase.setPurchaseMethod',
      { templateId: form.templateId ?? '', purchaseMethod: form.purchaseMethod ?? '' },
      url,
      req,
    ),
    policyHref(url, false),
    policyHref(url, true),
  )

/** The vendor prices list, its billing policy form and the native price form of an older page. */
export const vendorPricesRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      if (form.action === 'method') return savePolicy(ctx, url, req, form)
      return redirect(
        await saveSupplierInfo(ctx, url, req, form),
        vendorPriceHref(url, vendorPriceCollection),
      )
    }
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    const legacy = readRecordModalTarget(url)
    if (legacy?.kind === 'purchase.vendorPrice') {
      const back = new URL(url)
      for (const key of ['record', 'recordTab', 'tab', 'dialog', 'dialogId']) back.searchParams.delete(key)
      return seeOther(vendorPriceHref(url, vendorPricePath(legacy.id), `${back.pathname}${back.search}`))
    }
    const allows = (fn: string) => ctx.allows(fn, url, req)
    if (!(await allows('purchase.listSupplierInfo'))) return text('Forbidden', { status: 403 })
    const [canSave, canImport, canSetPolicy] = await Promise.all([
      allows('purchase.saveSupplierInfo'),
      allows('purchase.importSupplierInfo'),
      allows('purchase.setPurchaseMethod'),
    ])
    const policy = url.searchParams.get('policy') === '1'
    if (policy && !canSetPolicy) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'purchase_backend.pricelists.title',
      view: vendorPricesPageView,
      words: PURCHASE_WORDS,
      prepare: async (_) => {
        const target = rowListTarget(url, `${url.pathname}${url.search}`, vendorPriceCollection)!
        const [bar, setup, form] = await Promise.all([
          rowListBar(ctx, url, req, vendorPricelistListSearch, target, vendorPriceSearchOptions(_)),
          purchaseSetup(ctx, url, req),
          policy ? policyForm(ctx, url, req, _) : null,
        ])
        return {
          rows: vendorPriceListProps(_, {
            href: `${target.pathname}${target.search}`,
            read: vendorPriceHref(url, `${vendorPriceCollection}/read`),
            page: vendorPriceHref(url, `${vendorPriceCollection}/{id}`).replace('%7Bid%7D', '{id}'),
            bar,
            headerLinks: [
              ...(canSetPolicy
                ? [{ label: _('purchase_backend.action.openMethod'), over: { policy: '1', invalid: null } }]
                : []),
              ...(canSave && canImport
                ? [
                    {
                      label: _('purchase_backend.action.importPrices'),
                      over: { [RECORD_PARAM]: `purchase.supplierImport:${RECORD_NEW_ID}` },
                    },
                  ]
                : []),
              ...(canSave
                ? [
                    {
                      label: _('purchase_backend.action.addVendorPrice'),
                      page: vendorPriceHref(url, vendorPricePath('new')),
                      variant: 'primary' as const,
                    },
                  ]
                : []),
            ],
          }),
          policy: form,
          invalid: url.searchParams.get('invalid'),
          setup: { pickingTypes: setup.pickingTypes.length, vendors: setup.vendors.length },
        }
      },
    })
  }

/** The price being written; the native form posts back here. */
export const newVendorPriceRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      return redirect(
        await saveSupplierInfo(ctx, url, req, await readForm(req)),
        vendorPriceHref(url, vendorPriceCollection),
        vendorPriceHref(url, vendorPricePath('new')),
      )
    }
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    return vendorPricelistPageRoute(ctx, url, req, 'new')
  }

export const vendorPriceRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) =>
    req.method === 'GET' ? vendorPricelistPageRoute(ctx, url, req, params.id) : text('GET', { status: 405 })
