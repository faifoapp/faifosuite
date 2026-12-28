import type { FaifoTableRow } from 'faifo-design'
import { formatMoney } from '../../../../ui/index.ts'
import { PARTNER_TYPES, PAYMENT_RECORD_STATES, PAYMENT_TYPES } from '../../../account/functions.ts'
import { accountGroupLabel, type AnyRow, type Translator } from '../../route-kit.ts'
import { paymentListSearch } from '../../search.ts'
import { paymentColumns } from '../document-list/columns.ts'
import type { DocumentList, DocumentRow } from '../document-list/types.ts'
import { PAYMENTS_PATH } from '../document-list/paths.ts'
import { labelOf, optionsOf } from '../shared.tsx'

/** Open items the footer counts, as many as the payment form offers. */
const OPEN_ITEM_LIMIT = 200

export const paymentRow = (_: Translator, row: DocumentRow): FaifoTableRow => ({
  id: row.id,
  // A row opens the journal entry the payment wrote.
  moveId: String(row.moveId ?? ''),
  name: String(row.name),
  date: String(row.accountingDate ?? row.date ?? '').slice(0, 10),
  type: labelOf(_, 'paymentType', row.paymentType),
  partner: `${String(row.partnerName || '—')} · ${labelOf(_, 'partnerType', row.partnerType)}`,
  amount: formatMoney(_, row.amount, row.currency),
  state: String(row.state),
})

export const paymentList: DocumentList = {
  path: PAYMENTS_PATH,
  read: 'account.listPayments',
  create: 'account.registerPayment',
  marker: 'account-payment',
  barName: 'account-payment-filter',
  bodyId: 'account-payment-list',
  search: paymentListSearch,
  words: {
    title: 'account_backend.payments.title',
    create: 'account_backend.action.registerPayment',
    empty: 'account_backend.payment.empty',
    emptyHint: 'account_backend.payment.emptyHint',
  },
  open: { path: '/admin/accounting/entries/{id}', idField: 'moveId' },
  columns: async (_) => paymentColumns(_),
  fieldChoices: (_) => ({
    paymentType: optionsOf(_, 'paymentType', PAYMENT_TYPES),
    partnerType: optionsOf(_, 'partnerType', PARTNER_TYPES),
    state: optionsOf(_, 'paymentStatus', PAYMENT_RECORD_STATES),
  }),
  // A payment's state has its own words; the shared label reads `state` as an entry's.
  groupLabel: (_, key, value) =>
    key === 'state' ? labelOf(_, 'paymentStatus', value) : accountGroupLabel(_, key, value),
  readArgs: (target) => {
    // One partner, named by whoever linked here: not a preset, because the partners are a
    // collection rather than a fixed list, and not something the bar should drop by accident.
    const partnerId = target.searchParams.get('partnerId')
    return partnerId ? { partnerId } : {}
  },
  view: paymentRow,
  summary: (_, totals, open) =>
    [
      ...['total', 'inbound', 'outbound'].map(
        (key) => `${_(`account_backend.payment.summary.${key}`)}: ${String(totals[key] ?? 0)}`,
      ),
      ...(open === null ? [] : [open]),
    ].join(' · '),
  extraTotal: async (_, ctx, url, req) => {
    if (!(await ctx.allows('account.listOpenItems', url, req))) return null
    const items = (await ctx.call('account.listOpenItems', { limit: OPEN_ITEM_LIMIT }, url, req)) as AnyRow[]
    return `${_('account_backend.payment.summary.open')}: ${String(items.length)}`
  },
}
