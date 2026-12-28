import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import { formatMoney } from '../../../../ui/money-format.ts'
import type { AnyRow } from '../../../backend/row-list.ts'

export const STATES = ['draft', 'submitted', 'approved', 'posted', 'refused', 'cancel'] as const

/** A spend without an invoice reads as where it goes: the purchase list or a cost not deducted. */
export const documentWord = (row: AnyRow): string =>
  row.document === 'none' && row.noInvoice
    ? `noInvoice_${String(row.noInvoice)}`
    : `document_${String(row.document)}`

const STATE_TONES = {
  draft: 'neutral',
  submitted: 'warning',
  approved: 'info',
  posted: 'positive',
  refused: 'danger',
  cancel: 'neutral',
} as const

const text = (
  _: Translator,
  key: string,
  word: string,
  more: Partial<RowListColumn> = {},
): RowListColumn => ({
  key,
  label: _(`expense.${word}`),
  format: { kind: 'text', field: key },
  ...more,
})

export const expenseColumns = (_: Translator): RowListColumn[] => [
  text(_, 'name', 'name', { priority: 'primary', sortKey: 'name' }),
  text(_, 'date', 'date', { kind: 'date', sortKey: 'date' }),
  text(_, 'ref', 'ref', { priority: 'secondary', width: 'wide' }),
  text(_, 'sellerName', 'sellerName', { optional: true }),
  text(_, 'sellerIdNumber', 'sellerIdNumber', { optional: true }),
  text(_, 'sellerAddress', 'sellerAddress', { optional: true, width: 'wide' }),
  text(_, 'branch', 'branchId'),
  text(_, 'category', 'categoryId'),
  // Left to the column picker: with them the state is cut off on a 1440 screen.
  text(_, 'source', 'source', { optional: true }),
  text(_, 'document', 'document', { optional: true }),
  text(_, 'total', 'total', { align: 'end', kind: 'currency', sortKey: 'total' }),
  {
    key: 'state',
    label: _('expense.state'),
    kind: 'status',
    format: {
      kind: 'status',
      field: 'state',
      tones: Object.fromEntries(
        STATES.map((state) => [state, { label: _(`expense.state_${state}`), tone: STATE_TONES[state] }]),
      ),
    },
  },
]

/** What the purchase list 02/TNDN asks of each spend. */
export const LIST02_COLUMNS = [
  'name',
  'date',
  'sellerName',
  'sellerIdNumber',
  'sellerAddress',
  'ref',
  'total',
]

const dayText = (value: unknown) => {
  const [year, month, day] = String(value ?? '').split('-')
  return year && month && day ? `${day}/${month}/${year}` : ''
}

/** One expense as the table draws it: text already in the reader's language and currency. */
export const expenseRow = (_: Translator, row: AnyRow): FaifoTableRow => ({
  id: String(row.id),
  name: String(row.name ?? ''),
  date: dayText(row.date),
  ref: String(row.ref ?? ''),
  sellerName: String(row.sellerName ?? ''),
  sellerIdNumber: String(row.sellerIdNumber ?? ''),
  sellerAddress: String(row.sellerAddress ?? ''),
  branch: String(row.branch ?? ''),
  category: String(row.category ?? ''),
  source: _(`expense.source_${String(row.source)}`),
  document: _(`expense.${documentWord(row)}`),
  // Expenses are kept in đồng; a claimed amount keeps the decimals it was entered with.
  total: formatMoney(_, Number(row.total ?? 0), 'VND', { maximumFractionDigits: 2 }),
  state: String(row.state),
})
