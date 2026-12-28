import { formIssueMessages } from '../../../backend/forms.ts'
import { randomUUID } from 'node:crypto'
import { json, text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { scopeQuery } from '../../../../ui/scope.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'

export const readVendorPricelist = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
) => {
  const creating = id === 'new'
  if (!(await ctx.allows(creating ? 'purchase.saveSupplierInfo' : 'purchase.listSupplierInfo', url, req)))
    return { status: 403 } as const
  const record = creating
    ? {}
    : ((await ctx.call('purchase.listSupplierInfo', {}, url, req)) as Row[]).find((row) => row.id === id)
  if (!record) return { status: 404 } as const
  const save = await ctx.allows('purchase.saveSupplierInfo', url, req)
  const read = (fn: string, input: Row = {}) => optionalRead<Row[]>(ctx, fn, input, url, req, [])
  const [units, companies, pickingTypes] = await Promise.all([
    read('uom.listUnits'),
    read('company.listCompanies'),
    read('stock.listPickingTypes'),
  ])
  const ownPartnerIds = companies.flatMap(({ partnerId }) => (partnerId ? [String(partnerId)] : []))
  const [vendors, templates, variants] = await Promise.all([
    read(
      'partner.listPartners',
      creating
        ? { limit: 50, excludeIds: ownPartnerIds }
        : { ids: [record.partnerId], includeArchived: true },
    ),
    read(
      'product.listTemplates',
      creating ? { limit: 50, purchaseOk: true } : { ids: [record.productTemplateId] },
    ),
    creating
      ? read('product.listVariants', { limit: 50, purchaseOk: true })
      : record.productId
        ? read('product.listVariants', { ids: [record.productId], includeArchived: true })
        : [],
  ])
  const identity = await ctx.requestIdentityOf(url, req)
  const company = companies.find((row) => row.id === identity?.company)
  const lang: 'vi' | 'en' = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  const manifest = await ctx.live(req)
  const envelope = {
    data: {
      record,
      save,
      lang,
      draftId: creating ? randomUUID() : id,
      companyLabel: company?.name ?? company?.code ?? identity?.company ?? null,
      currency: company?.currency ?? null,
      choices: { partners: vendors, templates, variants, units },
      ownPartnerIds,
      requestQuery: scopeQuery(url),
      setup: {
        pickingTypes: pickingTypes.filter((type) => type.code === 'incoming').length,
        vendors: vendors.length,
      },
    },
    messages: {
      ...Object.fromEntries(
        Object.entries(manifest.messages?.[lang] ?? {}).filter(
          ([key]) => key.startsWith('purchase_backend.') || key.startsWith('backend.relation.'),
        ),
      ),
      ...formIssueMessages(manifest, lang),
      ...USER_RECORD_LABELS[lang],
    },
  }
  return { status: 200, envelope } as const
}

export const vendorPricelistContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const result = await readVendorPricelist(ctx, url, req, params.id)
    if (result.status !== 200)
      return text(result.status === 403 ? 'Forbidden' : 'Not found', { status: result.status })
    return json(result.envelope)
  }
