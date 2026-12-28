// What the customer invoice list and the vendor bill list share: both are ledger moves.
import type { FaifoTableRow } from 'faifo-design'
import { formatMoney } from '../../../../ui/index.ts'
import { MOVE_STATES, PAYMENT_STATES } from '../../../account/functions.ts'
import { accountGroupLabel, type Translator } from '../../route-kit.ts'
import { labelOf, moveTitle, optionsOf } from '../shared.tsx'
import type { DocumentList, DocumentRow } from './types.ts'

export const invoiceRow = (_: Translator, row: DocumentRow): FaifoTableRow => ({
  id: row.id,
  name: moveTitle(_, row),
  partner: String(row.partnerName || '—'),
  date: String(row.accountingDate ?? row.date ?? '').slice(0, 10),
  type: labelOf(_, 'moveType', row.moveType),
  state: String(row.state),
  payment: String(row.paymentState),
  total: formatMoney(_, row.amountTotal, row.currency),
})

/** One list of moves of `types`, with `words` naming its messages (`customerInvoice`, `vendorBill`). */
export const invoiceList = (
  types: readonly string[],
  words: 'customerInvoice' | 'vendorBill',
): Pick<
  DocumentList,
  'read' | 'create' | 'fieldChoices' | 'groupLabel' | 'readArgs' | 'view' | 'summary'
> => ({
  read: 'account.listMoves',
  create: 'account.createInvoice',
  fieldChoices: (_) => ({
    moveType: optionsOf(_, 'moveType', types),
    state: optionsOf(_, 'moveState', MOVE_STATES),
    paymentState: optionsOf(_, 'paymentState', PAYMENT_STATES),
  }),
  groupLabel: accountGroupLabel,
  readArgs: () => ({ moveTypes: types }),
  view: invoiceRow,
  summary: (_, totals) =>
    ['total', 'draft', 'posted', 'unpaid']
      .map((key) => `${_(`account_backend.${words}.summary.${key}`)}: ${String(totals[key] ?? 0)}`)
      .join(' · '),
})
