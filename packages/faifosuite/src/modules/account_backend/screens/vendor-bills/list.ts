import type { ServeContext } from '@faifoapp/ketjs'
import { VENDOR_BILL_TYPES } from '../../route-kit.ts'
import { vendorBillListSearch } from '../../search.ts'
import { invoiceColumns, statusColumn } from '../document-list/columns.ts'
import { invoiceList } from '../document-list/invoices.ts'
import type { DocumentList, Request } from '../document-list/types.ts'
import { VENDOR_BILLS_PATH } from '../document-list/paths.ts'

const MATCHES = 'purchase.listBillMatches'

export type VendorBillMatchState = { status: 'none' | 'ok' | 'mismatch'; held: boolean }

/** How a bill matches its purchase orders shows when Purchasing is composed and readable (#1737). */
const showsMatching = async (ctx: ServeContext, url: URL, req: Request) =>
  Boolean((await ctx.live(req)).functions?.[MATCHES]) && (await ctx.allows(MATCHES, url, req))

/** A bill on hold says so before it says how it matches; one with nothing to match reads as a dash. */
export const matchingOf = (state: VendorBillMatchState): string =>
  state.held ? 'held' : state.status === 'none' ? '—' : state.status

export const vendorBillList: DocumentList = {
  ...invoiceList(VENDOR_BILL_TYPES, 'vendorBill'),
  path: VENDOR_BILLS_PATH,
  marker: 'account-vendor-bill',
  barName: 'account-vendor-bill-filter',
  bodyId: 'account-vendor-bill-list',
  search: vendorBillListSearch,
  words: {
    title: 'account_backend.vendorBills.title',
    create: 'account_backend.action.create',
    empty: 'account_backend.vendorBill.empty',
    emptyHint: 'account_backend.vendorBill.emptyHint',
  },
  open: { path: `${VENDOR_BILLS_PATH}/{id}` },
  columns: async (_, ctx, url, req) =>
    invoiceColumns(
      _,
      (await showsMatching(ctx, url, req))
        ? [
            statusColumn(
              'matching',
              _('account_backend.billMatch.column'),
              [
                { value: 'held', label: _('account_backend.billMatch.held') },
                { value: 'mismatch', label: _('account_backend.billMatch.mismatch') },
                { value: 'ok', label: _('account_backend.billMatch.matched') },
              ],
              { held: 'warning', mismatch: 'danger', ok: 'positive' },
            ),
          ]
        : [],
    ),
  complete: async (rows, ctx, url, req) => {
    if (!(await showsMatching(ctx, url, req))) return new Map()
    const found = (await ctx.call(MATCHES, { ids: rows.map((row) => String(row.id)) }, url, req)) as Array<
      VendorBillMatchState & { id: string }
    >
    return new Map(found.map((state) => [String(state.id), { matching: matchingOf(state) }]))
  },
}
