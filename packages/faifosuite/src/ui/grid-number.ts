// Numbers of an entry grid kept digit for digit. The grid's own number cell rounds what it reads and
// shows two decimals; a column spread with `GRID_NUMBER` is read, shown and posted exactly instead.
// Client-safe: the grid's browser entry and the routes that read its posts share it.
import { formatLocaleNumber, parseLocaleNumber } from 'faifo-design'
import type { FaifoGridIslandColumn, FaifoGridIslandConfig, FaifoGridRow } from 'faifo-design'
import { formatNumber } from './number-format.ts'

/** An exact number column, before its key and label. `exactGridNumbers` gives it its reader. */
export const GRID_NUMBER = {
  type: 'number',
  align: 'end',
  exact: true,
} as const

/** What a cell says of a number with more decimals than its currency keeps. */
export const gridDigitsMessage = (lang: 'vi' | 'en', digits: number): string =>
  digits === 0
    ? lang === 'en'
      ? 'Enter a whole amount: this currency has no fraction'
      : 'Nhập số tiền nguyên: đồng tiền này không có phần lẻ'
    : lang === 'en'
      ? `Enter at most ${digits} decimals`
      : `Nhập tối đa ${digits} chữ số lẻ`

/**
 * An exact column for money the ledger keeps with so many decimals, none for the đồng. The ledger rounds
 * what is finer, so such an amount stays in its cell with the reason and the form is not sent.
 */
export const gridMoney = (lang: 'vi' | 'en', digits = 0) =>
  ({ ...GRID_NUMBER, digits, digitsMessage: gridDigitsMessage(lang, digits) }) as const

/**
 * What a `number` cell holds, as the plain decimal text the money helpers read. A value that is no
 * number passes through for the server to judge.
 */
export const gridDecimal = (value: unknown): unknown => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return value
  // JavaScript writes 1e21 and above, and below 1e-6, with an exponent.
  const powered = /^(-?)(\d)(?:\.(\d+))?e([+-])(\d+)$/u.exec(String(value))
  if (!powered) return String(value)
  const [, sign, first, rest = '', way, power] = powered
  return way === '+'
    ? `${sign}${first}${rest.padEnd(Number(power), '0')}`
    : `${sign}0.${'0'.repeat(Number(power) - 1)}${first}${rest}`
}

/** Whether a cell's number has more decimals than `digits`, zeros at the end aside. */
export const gridFinerThan = (value: unknown, digits: number): boolean => {
  const fraction = /^\s*[+-]?\d*\.(\d*?)0*\s*$/u.exec(String(gridDecimal(value) ?? ''))
  return (fraction?.[1]?.length ?? 0) > digits
}

type ChangedRow = { id: string; row: FaifoGridRow }

/** The changed money cells with more decimals than their column keeps, and what each says of it. */
export const finerMoney = (
  { columns }: Pick<FaifoGridIslandConfig, 'columns'>,
  changes: { added: readonly ChangedRow[]; updated: readonly ChangedRow[] },
): Record<string, Record<string, string>> => {
  const errors: Record<string, Record<string, string>> = {}
  for (const column of columns as (FaifoGridIslandColumn & { digits?: number; digitsMessage?: string })[])
    if (column.digits !== undefined)
      for (const { id, row } of [...changes.added, ...changes.updated])
        if (gridFinerThan(row[column.field ?? column.key], column.digits))
          errors[id] = { ...errors[id], [column.key]: column.digitsMessage ?? '' }
  return errors
}

// The digits the grid opens a number's editor with: ten decimals at most, ungrouped.
const editorDigits = (value: number): string => formatNumber('en', value, 10).replaceAll(',', '')

/**
 * What a cell holds for saved or typed decimal text: a number when the grid shows every digit of it, or
 * else the text itself, as for a number JavaScript writes as "1e+21". Text that is no plain decimal
 * passes through.
 */
export const gridNumber = (value: unknown): unknown => {
  if (value === null || value === undefined || value === '') return null
  const text = gridDecimal(value)
  if (typeof text !== 'string' || !/^-?\d+(?:\.\d+)?$/u.test(text)) return value
  const plain = text.includes('.') ? text.replace(/\.?0+$/u, '') : text
  const number = Number(plain)
  return editorDigits(number) === plain && !String(number).includes('e+') ? number : plain
}

/** The decimal mark of a language. */
const decimalMark = (locale: string): string => formatLocaleNumber('0.1', locale).charAt(1)

/** The decimal text of a cell, as its editor writes it: "1234.5" is "1234,5" in Vietnamese. */
export const gridEditorText = (plain: string, locale: string): string =>
  plain.replace('.', decimalMark(locale))

// One sign, and a currency or percent sign only before or after the digits, never among them.
const WRITTEN =
  /^([+\-−]?)\s*(?:(?:₫|\$|VND|USD)\s*)?([+\-−]?)([\d.,](?:[\d.,\s]*\d)?)\s*(?:₫|\$|%|VND|USD|đ)?$/iu

/** The plain decimal a reader wrote, '' for blank text and null for text that is no number. */
const readNumber = (text: string, locale: string): string | null => {
  const written = text.trim()
  if (!written) return ''
  const match = WRITTEN.exec(written)
  if (!match || (match[1] && match[2])) return null
  const [, before, after, digits = ''] = match
  // Spaces may only group thousands, and not beside another grouping mark: "1 2" is not twelve.
  if (/\s/u.test(digits)) {
    const [whole = '', ...fraction] = digits.split(decimalMark(locale))
    if (fraction.length > 1 || !/^\d{1,3}(?:\s\d{3})+$/u.test(whole) || /\D/u.test(fraction.join('')))
      return null
  }
  return parseLocaleNumber(`${before || after}${digits}`, locale)
}

/** Below zero, zero or above, as the first plain decimal is less than, equal to or more than the second. */
const compareDecimals = (left: string, right: string): number => {
  const [a, b] = [left.split('.'), right.split('.')]
  const scale = Math.max(a[1]?.length ?? 0, b[1]?.length ?? 0)
  const [x, y] = [a, b].map(([whole, rest = '']) => BigInt(`${whole}${rest.padEnd(scale, '0')}`))
  return x! < y! ? -1 : x! > y! ? 1 : 0
}

/**
 * Whether text too long for a number is inside the column's limits, which the grid checks on numbers
 * only. Compared as decimals: as a number, 99.999999999999999 is 100.
 */
const within = (plain: string, { min, max }: FaifoGridIslandColumn): boolean =>
  (min === undefined || compareDecimals(plain, String(gridDecimal(min))) >= 0) &&
  (max === undefined || compareDecimals(plain, String(gridDecimal(max))) <= 0)

type ExactColumn = FaifoGridIslandColumn & {
  format: (value: unknown) => string
  parse: (text: string) => unknown
}

const exactColumn = (column: FaifoGridIslandColumn, locale: string): ExactColumn => ({
  ...column,
  format: (value) => formatLocaleNumber(gridDecimal(value) as string | null, locale),
  // Read from the text alone: a paste and a closed editor both say what the cell is to hold.
  parse: (text) => {
    const plain = readNumber(text, locale)
    if (plain === null) return undefined
    const value = gridNumber(plain)
    return typeof value === 'string' && !within(value, column) ? undefined : value
  },
})

/** The grid's config with a reader and a writer on its exact number columns. */
export const exactGridNumbers = (config: FaifoGridIslandConfig): FaifoGridIslandConfig => ({
  ...config,
  columns: config.columns.map((column) =>
    'exact' in column && column.exact ? exactColumn(column, config.locale ?? 'vi') : column,
  ),
})
