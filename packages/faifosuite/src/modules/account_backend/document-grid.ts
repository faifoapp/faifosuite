import { addDecimals, scaleOf } from '../account/money.ts'
import type { Route, ServeContext, Row } from '@faifoapp/ketjs'
import type { FaifoGridIslandColumn } from 'faifo-design'
import {
  editGridControl,
  GRID_NUMBER,
  gridDecimal,
  gridDigitsMessage,
  gridFinerThan,
  gridMoney,
  gridNumber,
} from '../backend/edit-grid.ts'
import { ketGridLocale } from '../../ui/ket-grid-locale.ts'

export function documentRows(move: Row): Row[] {
  const lines = (move.lines as Row[]) ?? []
  return lines
    .filter((line) => move.moveType === 'entry' || String(line.id).startsWith(`${move.id}:base`))
    .map((line) => ({
      ...line,
      description: line.name,
      accountId: line.accountId,
      lineAmount: addDecimals(line.debit ?? '0', line.credit ?? '0'),
    }))
}

const NUMBERS = ['debit', 'credit', 'quantity', 'priceUnit', 'discount'] as const

/** Posted cells with their numbers as the decimal text the domain takes, a cleared one as blank. */
const postedValues = (values: Row): Row => {
  const read: Row = { ...values }
  for (const key of NUMBERS) if (Object.hasOwn(read, key)) read[key] = gridDecimal(read[key]) ?? ''
  return read
}

/** The names of the records the saved lines point to, so a cell never shows an id. */
export type DocumentGridNames = Record<'products' | 'units' | 'partners', Row[]>

const named = (rows: Row[]) =>
  rows.map((row) => ({ value: String(row.id), label: String(row.displayName ?? row.name) }))

/** Replay only edits to rows in this server snapshot; the domain claims its revision before writing. */
export function documentGridRows(value: string | undefined, rows: Row[]): Row[] | null {
  try {
    const posted = JSON.parse(value ?? '')
    if (
      !posted ||
      !Array.isArray(posted.added) ||
      !Array.isArray(posted.updated) ||
      !Array.isArray(posted.removed)
    )
      return null
    const byId = new Map(rows.map((row) => [String(row.id), { ...row }]))
    for (const edit of posted.updated) {
      if (!byId.has(edit.id) || !edit.values || typeof edit.values !== 'object') return null
      const values = postedValues(edit.values)
      // A deliberate tax-picker change replaces the selection; unrelated edits
      // retain the complete server snapshot, including compound taxes.
      if (Object.hasOwn(values, 'taxId') && values.taxId !== byId.get(edit.id)?.taxId)
        values.taxIds = values.taxId ? [values.taxId] : []
      byId.set(edit.id, { ...byId.get(edit.id), ...values, id: edit.id })
    }
    for (const id of posted.removed) {
      if (!byId.has(id)) return null
      byId.delete(id)
    }
    for (const added of posted.added) {
      if (!added.id || byId.has(added.id) || !added.values || typeof added.values !== 'object') return null
      byId.set(added.id, { ...postedValues(added.values), id: added.id })
    }
    if (posted.order !== null && posted.order !== undefined) {
      if (
        !Array.isArray(posted.order) ||
        new Set(posted.order).size !== byId.size ||
        posted.order.length !== byId.size ||
        posted.order.some((id: string) => !byId.has(id))
      )
        return null
      return posted.order.map((id: string) => byId.get(id)!)
    }
    return [...byId.values()]
  } catch {
    return null
  }
}

/**
 * Why the rows of a journal entry are not sent to the ledger, which would round them: a debit or credit
 * finer than the currency. Null when every amount can be kept as written.
 */
export const documentGridRefusal = (move: Row, rows: Row[] | null, lang: 'vi' | 'en'): string | null => {
  if (move.moveType !== 'entry' || !rows) return null
  const digits = scaleOf(move.currency)
  return rows.some((row) => gridFinerThan(row.debit, digits) || gridFinerThan(row.credit, digits))
    ? gridDigitsMessage(lang, digits)
    : null
}

export async function documentGridControl(
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  move: Row,
  accounts: { value: string; label: string }[],
  taxes: Row[],
  names: DocumentGridNames,
  carry?: string,
) {
  const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  const _ = ctx.translate(lang)
  const col = (key: string, label: string, width = 100): FaifoGridIslandColumn => ({
    key,
    label: _(label),
    type: 'text',
    editable: true,
    width,
  })
  const rows = documentRows(move)
  // Saved text is shown as a number of the reader's language. The posted edits are laid over the text
  // itself, so a cell nobody changed keeps every digit.
  const number = (
    key: string,
    label: string,
    width: number,
    limits: { min?: number; max?: number } = {},
  ) => ({
    ...col(key, label, width),
    ...GRID_NUMBER,
    ...limits,
  })
  const money = (key: string, label: string) => ({
    ...number(key, label, 120, { min: 0 }),
    ...gridMoney(lang, scaleOf(move.currency)),
  })
  const account: FaifoGridIslandColumn = {
    ...col('accountId', 'account_backend.field.accountId', 140),
    type: 'combobox',
    options: accounts,
    required: true,
  }
  const columns: FaifoGridIslandColumn[] =
    move.moveType === 'entry'
      ? [
          account,
          { ...col('description', 'account_backend.field.name', 180), grow: 1 },
          {
            ...col('partnerId', 'account_backend.field.partnerId', 150),
            type: 'combobox',
            options: named(names.partners),
            search: { listFunction: 'partner.listPartners', labelField: 'name' },
          },
          money('debit', 'account_backend.field.debit'),
          money('credit', 'account_backend.field.credit'),
        ]
      : [
          {
            ...col('productId', 'account_backend.document.product', 150),
            type: 'combobox',
            options: named(names.products),
            search: {
              listFunction: 'product.listVariants',
              labelField: 'displayName',
              labelFallbackField: 'name',
            },
            resets: ['productUomId'],
          },
          { ...col('description', 'account_backend.field.name', 170), grow: 1 },
          {
            ...col('productUomId', 'account_backend.document.unit', 80),
            type: 'combobox',
            options: named(names.units),
            search: { listFunction: 'uom.listUnits', labelField: 'name' },
          },
          number('quantity', 'account_backend.document.quantity', 75, { min: 0 }),
          number('priceUnit', 'account_backend.document.price', 110),
          number('discount', 'account_backend.document.discount', 65, { min: 0, max: 100 }),
          {
            ...col('taxId', 'account_backend.document.tax', 95),
            type: 'select',
            options: [
              { value: '', label: '—' },
              ...taxes.map((t) => ({ value: String(t.id), label: String(t.name) })),
            ],
          },
          account,
          { ...number('lineAmount', 'account_backend.document.savedAmount', 115), editable: false },
        ]
  return editGridControl(ctx, url, req, 'document-lines', {
    name: 'lines',
    label: _('account_backend.lines.title'),
    ...ketGridLocale(lang),
    rows: rows.map((row) => ({
      ...row,
      ...Object.fromEntries([...NUMBERS, 'lineAmount'].map((key) => [key, gridNumber(row[key])])),
    })),
    columns,
    carry: carry ?? null,
    removable: true,
    reorderable: true,
    newRow: {
      description: '',
      accountId: '',
      quantity: 1,
      priceUnit: 0,
      discount: 0,
      debit: 0,
      credit: 0,
    },
  })
}
