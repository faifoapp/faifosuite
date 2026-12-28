import { scopeQuery } from '../../../../ui/scope.ts'
import { formatMoney, formatDateTime } from '../../../../ui/format.ts'
import { timezoneOf } from '../../../backend/screen.ts'
import { randomUUID } from 'node:crypto'
import { json, text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { formIssueMessages } from '../../../backend/forms.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'

type Req = Parameters<Route>[1]

export const purchaseOrderPresentation = async (ctx: ServeContext, url: URL, req: Req, record: Row) => {
  const lang = ctx.localeOf(url, req) === 'en' ? ('en' as const) : ('vi' as const)
  const [timezone, manifest] = await Promise.all([timezoneOf(ctx, url, req), ctx.live(req)])
  const translator = ctx.translate(lang)
  const date = (value: unknown) =>
    value && !Number.isNaN(Date.parse(String(value)))
      ? formatDateTime(lang, new Date(String(value)), { dateStyle: 'medium', timeZone: timezone })
      : '—'
  const display = {
    dateOrder: date(record.dateOrder),
    datePlanned: date(record.datePlanned),
    validityDate: date(record.validityDate),
    amountUntaxed: formatMoney(translator, record.amountUntaxed, record.currency),
    amountTax: formatMoney(translator, record.amountTax, record.currency),
    amountTotal: formatMoney(translator, record.amountTotal, record.currency),
  }
  const lines = ((record.lines as Row[]) ?? []).map((row) => ({
    ...row,
    priceUnitLabel: formatMoney(translator, row.priceUnit, record.currency),
  }))
  const messages = Object.fromEntries(
    Object.entries(manifest.messages?.[lang] ?? {}).filter(
      ([key]) =>
        key.startsWith('purchase_backend.') ||
        key.startsWith('purchase.') ||
        key.startsWith('backend.relation.'),
    ),
  )
  return {
    lang,
    translator,
    display,
    lines,
    messages: { ...messages, ...formIssueMessages(manifest, lang), ...USER_RECORD_LABELS[lang] },
  }
}

/** Read through public functions so live company, branch and grant checks remain authoritative. */
export const purchaseOrderContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const creating = params.id === 'new'
    if (!(await ctx.allows(creating ? 'purchase.createOrder' : 'purchase.getOrder', url, req)))
      return text('Forbidden', { status: 403 })
    const record = creating
      ? { id: '', name: '', state: 'draft', lines: [], pickings: [], bills: [] }
      : ((await ctx.call('purchase.getOrder', { id: params.id }, url, req)) as Row | null)
    if (!record) return text('Not found', { status: 404 })
    const names = [
      'createOrder',
      'addLine',
      'updateLine',
      'removeLine',
      'saveLines',
      'sendRfq',
      'confirmOrder',
      'approveOrder',
      'finalApproveOrder',
      'resetToDraft',
      'syncReceipts',
      'receiveOrderReceipt',
      'lockOrder',
      'cancelOrder',
      'createVendorBill',
    ]
    const permissions = Object.fromEntries(
      await Promise.all(names.map(async (name) => [name, await ctx.allows(`purchase.${name}`, url, req)])),
    )
    const lookup = (fn: string, input: Record<string, unknown> = {}) =>
      optionalRead<Row[]>(ctx, fn, input, url, req, [])
    const ownPartners = creating ? await lookup('company.listCompanies') : []
    const [partners, purchasable, units, pickingTypes, journals, accounts, taxes] = await Promise.all([
      creating
        ? lookup('partner.listPartners', { limit: 50, excludeIds: ownPartners.map((row) => row.partnerId) })
        : lookup('partner.listPartners', { ids: [record.partnerId] }),
      // The line grid opens with these; it searches the rest of the catalogue as the reader types.
      permissions.addLine ? lookup('product.listVariants', { purchaseOk: true, limit: 200 }) : [],
      // Saved lines name their unit in the grid too.
      permissions.addLine || permissions.saveLines ? lookup('uom.listUnits') : [],
      creating ? lookup('stock.listPickingTypes') : [],
      permissions.createVendorBill ? lookup('account.listJournals', { type: 'purchase' }) : [],
      permissions.createVendorBill ? lookup('account.listAccounts') : [],
      permissions.addLine || permissions.updateLine
        ? lookup('account.listTaxes', { typeTaxUse: 'purchase' })
        : [],
    ])
    // A variant reads by its full name (the product's and its values), its code at the end; it
    // carries the product's own unit, which a new line takes.
    const variants = purchasable.map((variant) => ({
      ...variant,
      name: `${String(variant.displayName ?? variant.templateName)}${variant.defaultCode ? ` · ${variant.defaultCode}` : ''}`,
    }))
    const { lang, translator, display, lines, messages } = await purchaseOrderPresentation(
      ctx,
      url,
      req,
      record,
    )
    const receipts = pickingTypes.filter((row) => row.code === 'incoming' && row.active !== false)
    const reportId = ['draft', 'sent', 'to approve'].includes(String(record.state))
      ? 'purchase.rfq'
      : ['purchase', 'done'].includes(String(record.state))
        ? 'purchase.purchaseOrder'
        : null
    const reports = creating ? [] : await ctx.reportsOf(url, req, 'purchase.Order')
    const links = scopeQuery(url)
    const suffix = links ? `?${links}` : ''
    const [readReceipt, readBill] = await Promise.all([
      ctx.allows('stock.getPicking', url, req),
      ctx.allows('account.getMove', url, req),
    ])
    return json({
      data: {
        draftId: randomUUID(),
        reports: reports
          .filter((report) => report.id === reportId)
          .map((report) => ({
            label: translator(report.title),
            href: `/reports/${encodeURIComponent(report.id)}/${encodeURIComponent(params.id)}${suffix}`,
          })),
        record: {
          ...record,
          pickings: ((record.pickings as Row[]) ?? []).map((row) => ({
            ...row,
            href: readReceipt
              ? `/admin/stock/transfers/${encodeURIComponent(String(row.id))}${suffix}`
              : null,
          })),
          bills: ((record.bills as Row[]) ?? []).map((row) => ({
            ...row,
            href: readBill
              ? `/admin/accounting/vendor-bills/${encodeURIComponent(String(row.id))}${suffix}`
              : null,
          })),
          display,
          lines,
          partnerName: partners.find((row) => row.id === record.partnerId)?.name ?? record.partnerId,
          // T-27: a new order receives through the company's only receipt type, as a quotation starts in
          // its only warehouse; whoever has several picks one.
          ...(creating && receipts.length === 1 ? { pickingTypeId: receipts[0]!.id } : {}),
        },
        permissions,
        choices: {
          partners,
          ownPartners: ownPartners.map((row) => ({ id: row.partnerId })),
          variants,
          units,
          pickingTypes: receipts,
          journals,
          accounts,
          taxes: taxes.map((tax: Row) => ({
            ...tax,
            priceInclude: creating
              ? tax.priceInclude
              : record.taxPriceMode === 'included' ||
                (record.taxPriceMode == null && tax.legacyPriceInclude === true),
          })),
        },
        lang,
      },
      messages,
    })
  }
