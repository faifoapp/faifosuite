// A posted line as the general ledger and the partner ledger list it: its move's number, reference
// and date are flattened onto the row, where the search bar reads them.
import type { Translator } from '@faifoapp/ketjs'
import type { RowListColumn } from '../../../ui/client/row-list-island.tsx'
import { formatMoney } from '../../../ui/index.ts'
import { addDecimals } from '../../account/money.ts'
import type { AnyRow } from '../../backend/row-list.ts'
import { accountLabel } from '../route-kit.ts'
import { inScope } from '../../../ui/scope.ts'
import { ENTRIES_PATH } from './entries/paths.ts'

export const ledgerLine = (_: Translator, accounts: AnyRow[], row: AnyRow): AnyRow => {
  const move = (row.move ?? {}) as AnyRow
  return {
    ...row,
    moveName: move.name ?? '',
    ref: move.ref ?? '',
    accountingDate: move.accountingDate ?? move.date ?? '',
    accountName: accountLabel(_, accounts, row.accountId),
  }
}

export const ledgerLineView = (_: Translator, currency: unknown, row: AnyRow) => ({
  id: String(row.id),
  date: String(row.accountingDate ?? '').slice(0, 10),
  entry: String(row.moveName || row.moveId),
  moveId: String(row.moveId),
  account: String(row.accountName),
  contra: String(row.contraAccountCodes ?? ''),
  name: String(row.name ?? ''),
  debit: formatMoney(_, row.debit, currency),
  credit: formatMoney(_, row.credit, currency),
  residual: formatMoney(_, row.amountResidual, currency),
})

const amount = (_: Translator, key: 'debit' | 'credit' | 'residual'): RowListColumn => ({
  key,
  label: _(`account_backend.field.${key}`),
  kind: 'currency',
  align: 'end',
  format: { kind: 'text', field: key },
})

/** A line opens the entry it belongs to, in the scope the ledger shows; several lines open the same one. */
export const openEntry = (url: URL) =>
  ({
    kind: 'page',
    path: inScope(url, ENTRIES_PATH).replace(ENTRIES_PATH, `${ENTRIES_PATH}/{id}`),
    idField: 'moveId',
  }) as const

export const ledgerLineColumns = (_: Translator, extra: 'contra' | 'residual'): RowListColumn[] => [
  {
    key: 'date',
    label: _('account_backend.field.date'),
    priority: 'primary',
    format: { kind: 'date', field: 'date' },
    sortKey: 'accountingDate',
  },
  {
    key: 'entry',
    label: _('account_backend.field.entry'),
    format: { kind: 'text', field: 'entry' },
  },
  {
    // A ledger without the account each line posts to is a list of amounts: with no filter chosen it
    // is every account at once. Long names wrap, so both amounts stay in sight.
    key: 'account',
    label: _('account_backend.field.accountId'),
    width: 'wide',
    wrap: true,
    format: { kind: 'text', field: 'account' },
  },
  ...(extra === 'contra'
    ? [
        {
          key: 'contra',
          label: _('account_backend.books.contra'),
          format: { kind: 'text' as const, field: 'contra' },
        },
      ]
    : []),
  {
    key: 'name',
    label: _('account_backend.field.name'),
    width: 'wide',
    wrap: true,
    format: { kind: 'text', field: 'name' },
  },
  amount(_, 'debit'),
  amount(_, 'credit'),
  ...(extra === 'residual' ? [amount(_, 'residual')] : []),
]

export const sumOf = (rows: AnyRow[], key: string) =>
  rows.reduce((total, row) => addDecimals(total, row[key] ?? '0'), '0')
