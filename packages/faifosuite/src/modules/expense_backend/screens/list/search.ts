// What the expense list can be searched, filtered, grouped and sorted by.
import { defineRowList } from '../../../backend/row-list.ts'
import type { AnyRow, RowPreset } from '../../../backend/row-list.ts'
import { STATES, documentWord } from './columns.ts'

const preset = (key: string, label: string, group: string, match: (row: AnyRow) => boolean): RowPreset => ({
  key,
  label: `expense.${label}`,
  group,
  match,
})

export const expenseListSearch = defineRowList({
  key: 'expense.expenses',
  searchable: [
    { key: 'name' },
    { key: 'ref' },
    { key: 'sellerName' },
    { key: 'branch' },
    { key: 'category' },
  ],
  presets: [
    preset('mine', 'filter_mine', 'owner', (row) => row.mine === true),
    ...STATES.map((state) => preset(state, `state_${state}`, 'state', (row) => row.state === state)),
    // Both are kept for spends already booked: what still waits for its invoice, and the purchase list.
    preset(
      'awaiting',
      'filter_awaiting',
      'document',
      (row) => row.state === 'posted' && row.document === 'awaiting',
    ),
    preset(
      'list02',
      'filter_list02',
      'document',
      (row) => row.state === 'posted' && row.document === 'none' && row.noInvoice === 'list02',
    ),
  ],
  groupable: [
    { key: 'branch', label: 'expense.branchId' },
    { key: 'category', label: 'expense.categoryId' },
    { key: 'source', label: 'expense.source' },
    { key: 'document', label: 'expense.document' },
    { key: 'state', label: 'expense.state' },
  ],
  sortable: [
    { key: 'name', label: 'expense.name' },
    { key: 'date', label: 'expense.date' },
    { key: 'total', label: 'expense.total' },
  ],
  defaultSort: [{ key: 'date', dir: 'desc' }],
  value: (row, key) =>
    key === 'total' ? Number(row.total ?? 0) : key === 'document' ? documentWord(row) : row[key],
})

/**
 * The list URL with what its earlier filters wrote (`?filter=submitted&pageSize=25`) turned into the list
 * state it reads now, so links and bookmarks that hold them keep opening the same expenses.
 */
export const currentExpenseUrl = (url: URL): URL => {
  const current = new URL(url)
  const params = current.searchParams
  const chosen = params
    .getAll('filter')
    .filter((key) => expenseListSearch.presets?.some((p) => p.key === key))
  if (chosen.length) {
    const kept = params.getAll('filter').filter((key) => !chosen.includes(key))
    params.delete('filter')
    for (const token of kept) params.append('filter', token)
    for (const key of chosen) params.append('preset', key)
  }
  // Its pages were another size, so their numbers name other rows.
  if (params.has('pageSize')) {
    params.delete('pageSize')
    params.delete('page')
  }
  return current
}
