import { inScope } from '../../../../ui/scope.ts'
import { manualDocument } from '../../../account/functions/document-grid.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { markupOf } from '../../../../ui/markup-data.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { optional, printGroup } from '../../../backend/screen.ts'
import {
  documentGridControl,
  documentGridRefusal,
  documentGridRows,
  documentRows,
} from '../../document-grid.ts'
import {
  accountChoices,
  type AnyRow,
  crossSite,
  CUSTOMER_INVOICE_TYPES,
  rejection,
  type Rejection,
  succeeded,
  VENDOR_BILL_TYPES,
} from '../../route-kit.ts'
import { type BillMatchView, moveTitle } from '../index.ts'
import { MOVE_DIALOGS } from '../move-detail.tsx'
import { screenGuide } from '../guide.tsx'
import { type MoveDetailData, moveDetailView } from './view.ts'
import { MOVE_LISTS, moveHref, moveReturn, type MoveRouteFamily } from './return.ts'
import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { randomUUID } from 'node:crypto'

/** What the document page says, besides the shell's own words. */
const MOVE_WORDS = [
  'action.',
  'billGrid.',
  'billMatch.',
  'document.',
  'empty',
  'field.',
  'lines.',
  'move.',
  'moveState.',
  'moveType.',
  'paymentState.',
]

const moveFamily = (move: AnyRow): MoveRouteFamily =>
  (CUSTOMER_INVOICE_TYPES as readonly string[]).includes(String(move.moveType))
    ? 'customer'
    : (VENDOR_BILL_TYPES as readonly string[]).includes(String(move.moveType))
      ? 'vendor'
      : 'entry'

export const canonicalMovePath = (move: AnyRow, url: URL): string => {
  return moveHref(url, `${MOVE_LISTS[moveFamily(move)]}/${encodeURIComponent(String(move.id))}`)
}

export const accountMoveRoute =
  (family: MoveRouteFamily) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (req.method === 'POST' && crossSite(req)) return text('Forbidden', { status: 403 })
    let move = (await ctx.call('account.getMove', { id: params.id }, url, req)) as AnyRow | null
    if (!move)
      return text(ctx.translate(ctx.localeOf(url, req))('account_backend.move.notFound'), { status: 404 })
    if (moveFamily(move) !== family) return seeOther(canonicalMovePath(move, url))

    let rejected: Rejection | undefined
    if (req.method === 'POST') {
      const form = await readForm(req)
      const lines = form.action === 'save-lines' ? documentGridRows(form.lines, documentRows(move)) : null
      const refusal = documentGridRefusal(move, lines, ctx.localeOf(url, req) === 'en' ? 'en' : 'vi')
      const result =
        form.action === 'save-lines'
          ? refusal
            ? { ok: false, errors: [{ field: 'lines', message: refusal }] }
            : await ctx.call(
                'account.applyDocumentGrid',
                { id: params.id, expectedRevision: Number(form.expectedRevision), lines },
                url,
                req,
              )
          : form.action === 'post'
            ? await ctx.call(
                'account.postMove',
                {
                  id: params.id,
                  ...(form.expectedRevision ? { expectedRevision: Number(form.expectedRevision) } : {}),
                },
                url,
                req,
              )
            : form.action === 'cancel'
              ? await ctx.call(
                  'account.cancelMove',
                  {
                    id: params.id,
                    ...(form.expectedRevision ? { expectedRevision: Number(form.expectedRevision) } : {}),
                  },
                  url,
                  req,
                )
              : form.action === 'reverse'
                ? await ctx.call(
                    // A netting reopens the documents it settled; any other entry reverses as before.
                    family === 'entry' ? 'account.reverseNetting' : 'account.reverseMove',
                    { id: params.id, reversalId: form.reversalId || randomUUID() },
                    url,
                    req,
                  )
                : (form.action === 'hold' || form.action === 'release-hold') &&
                    (await ctx.live(req)).functions?.['purchase.holdBill']
                  ? await ctx.call(
                      form.action === 'hold' ? 'purchase.holdBill' : 'purchase.releaseBill',
                      { id: params.id, ...(form.action === 'hold' ? { reason: form.reason ?? '' } : {}) },
                      url,
                      req,
                    )
                  : form.action === 'accept-variance' &&
                      (await ctx.live(req)).functions?.['account.acceptBillVariance']
                    ? await ctx.call(
                        'account.acceptBillVariance',
                        { id: params.id, reason: form.reason ?? '' },
                        url,
                        req,
                      )
                    : form.action === 'add-line'
                      ? await ctx.call(
                          'account.addMoveLine',
                          {
                            id: form.lineId || randomUUID(),
                            moveId: params.id,
                            name: form.name ?? '',
                            accountId: form.accountId ?? '',
                            ...optional(form, 'partnerId'),
                            debit: form.debit || '0',
                            credit: form.credit || '0',
                          },
                          url,
                          req,
                        )
                      : null
      if (!result) return text('invalid action', { status: 400 })
      if (succeeded(result))
        // A reversal is a journal entry of its own, so the user lands on it rather
        // than on the document they just corrected.
        return seeOther(
          form.action === 'reverse'
            ? moveHref(
                url,
                `${MOVE_LISTS.entry}/${encodeURIComponent(String((result as { reversalId: unknown }).reversalId))}`,
              )
            : moveHref(url),
        )
      rejected = rejection(result, ctx.translate(ctx.localeOf(url, req)), form)
      move = (await ctx.call('account.getMove', { id: params.id }, url, req)) as AnyRow | null
      if (!move)
        return text(ctx.translate(ctx.localeOf(url, req))('account_backend.move.notFound'), { status: 404 })
    }
    const accounts = (await ctx.call('account.listAccounts', {}, url, req)) as AnyRow[]
    const lang = ctx.localeOf(url, req)
    const collaboration = await ctx.joint(url, req, 'account_backend:move.collaboration', {
      resModel: 'account.Move',
      resId: String(move.id),
      lang,
    })
    const wanted =
      move.moveType === 'out_invoice'
        ? 'account.customerInvoice'
        : move.moveType === 'in_invoice'
          ? 'account.vendorBill'
          : null
    const printable = (await ctx.reportsOf(url, req, 'account.Move')).filter((report) => report.id === wanted)
    // An entry a stock operation posted opens that transfer for whoever may read it (stock K25), as the
    // transfer opens its entry. `allows` answers yes to a superuser even without stock composed.
    const pickingId = move.sourceModule === 'stock' && String(move.id).match(/^stock-valuation:(.+)$/)?.[1]
    const stockSource =
      pickingId &&
      (await ctx.live(req)).functions?.['stock.getPicking'] &&
      (await ctx.allows('stock.getPicking', url, req))
        ? {
            name: String(move.ref ?? pickingId),
            href: inScope(url, `/admin/stock/transfers/${encodeURIComponent(pickingId)}`),
          }
        : undefined
    // A vendor bill shows how it matches its purchase orders when Purchasing is composed (#1737).
    const live = (await ctx.live(req)).functions ?? {}
    const billMatch =
      move.moveType === 'in_invoice' &&
      live['purchase.getBillMatch'] &&
      (await ctx.allows('purchase.getBillMatch', url, req))
        ? ((await ctx.call('purchase.getBillMatch', { id: move.id }, url, req)) as BillMatchView | null)
        : null
    const billLineEditor =
      billMatch?.lines.length &&
      move.state === 'draft' &&
      live['purchase.applyBillLineGrid'] &&
      (await ctx.allows('purchase.applyBillLineGrid', url, req))
        ? `${url.pathname}?${new URLSearchParams([...url.searchParams, ['record', `purchase.billLines:${move.id}`]])}`
        : undefined
    const canEditLines =
      move.state === 'draft' &&
      manualDocument(move, (move.lines as AnyRow[]) ?? []) &&
      (await ctx.allows('account.applyDocumentGrid', url, req))
    const taxes = (await ctx.allows('account.listTaxes', url, req))
      ? ((await ctx.call('account.listTaxes', {}, url, req)) as AnyRow[])
      : []
    /** The records the lines name, for whoever may read them. */
    const namesOf = async (field: string, listFunction: string, input = {}): Promise<AnyRow[]> => {
      const ids = [
        ...new Set(
          ((move.lines as AnyRow[]) ?? []).flatMap((line) => (line[field] ? [String(line[field])] : [])),
        ),
      ]
      return ids.length && (await ctx.allows(listFunction, url, req))
        ? ((await ctx.call(listFunction, { ids, limit: ids.length, ...input }, url, req)) as AnyRow[])
        : []
    }
    const variants = await namesOf('productId', 'product.listVariants', { includeArchived: true })
    const linesGrid = canEditLines
      ? await documentGridControl(
          ctx,
          url,
          req,
          move,
          accountChoices(ctx.translate(lang), accounts),
          taxes,
          {
            products: variants,
            units: await namesOf('productUomId', 'uom.listUnits'),
            partners:
              move.moveType === 'entry'
                ? await namesOf('partnerId', 'partner.listPartners', { includeArchived: true })
                : [],
          },
          rejected?.values.lines,
        )
      : undefined
    const partnerBalance =
      move.moveType !== 'entry' &&
      move.partnerId &&
      (await ctx.allows('account.documentPartnerBalance', url, req))
        ? ((await ctx.call(
            'account.documentPartnerBalance',
            { partnerId: move.partnerId },
            url,
            req,
          )) as AnyRow)
        : undefined
    const partner =
      move.partnerId && (await ctx.allows('partner.getPartner', url, req))
        ? ((await ctx.call('partner.getPartner', { id: move.partnerId }, url, req)) as AnyRow | null)
        : null
    const asked = url.searchParams.get('dialog')
    const returnHref = await moveReturn(ctx, url, req, family)
    const canPost = await ctx.allows('account.postMove', url, req)
    const canCancel = await ctx.allows('account.cancelMove', url, req)
    const canReverse = await ctx.allows(
      family === 'entry' ? 'account.reverseNetting' : 'account.reverseMove',
      url,
      req,
    )
    const holds =
      billMatch &&
      move.state === 'draft' &&
      live['purchase.holdBill'] &&
      (await ctx.allows('purchase.holdBill', url, req))
    const accepts =
      billMatch?.status === 'mismatch' &&
      !billMatch.acceptance &&
      move.state === 'draft' &&
      live['account.acceptBillVariance'] &&
      (await ctx.allows('account.acceptBillVariance', url, req))
    const lines = (move.lines as AnyRow[]) ?? []
    const held = move
    return adminClientPage(ctx, url, req, {
      app: 'accounting',
      // A draft has no journal number, so `name` is still its raw id — not a
      // browser-tab title.
      title: moveTitle(ctx.translate(lang), move),
      translate: false,
      words: MOVE_WORDS.map((prefix) => `account_backend.${prefix}`),
      view: moveDetailView,
      prepare: (_): MoveDetailData => ({
        move: held,
        partnerName: partner ? String(partner.name) : undefined,
        // A refused command shows its reason on the page instead of asking again.
        dialog: rejected ? null : (MOVE_DIALOGS.find((name) => name === asked) ?? null),
        lines,
        productNames: Object.fromEntries(
          variants.map((row) => [String(row.id), String(row.displayName ?? row.name)]),
        ),
        // The page names the accounts its lines use; the grid brings its own choices.
        accountOptions: accountChoices(
          _,
          accounts.filter((account) => lines.some((line) => line.accountId === account.id)),
        ),
        action: moveHref(url),
        returnHref,
        stockSource,
        partnerBalance,
        canPost,
        canCancel,
        canReverse,
        billLineEditor: billLineEditor || undefined,
        ...(billMatch
          ? {
              billMatch: {
                match: billMatch,
                currency: held.currency,
                action: holds ? moveHref(url) : null,
                acceptAction: accepts ? moveHref(url) : null,
              },
            }
          : {}),
        rejected,
        lineId: rejected?.values.lineId || randomUUID(),
        reversalId: rejected?.values.reversalId || randomUUID(),
        markup: {
          linesGrid: markupOf(linesGrid),
          collaboration: markupOf(collaboration),
          printActions: markupOf(printGroup(_, printable, String(held.id), url.search)),
        },
        // A vendor bill or credit note carries the vendor bills guide beside the accounting one.
        help: screenGuide(url, _.locale, held.moveType === 'in_invoice' || held.moveType === 'in_refund'),
      }),
    })
  }
