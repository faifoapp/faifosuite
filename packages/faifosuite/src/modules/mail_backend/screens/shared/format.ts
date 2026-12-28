import type { Row } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../../ui/date-format.ts'
import type { RowWords } from './work-list-shape.ts'

const DAY = { day: '2-digit', month: '2-digit', year: 'numeric' } as const

/** An instant on the reader's own clock. */
export const instant = ({ _, timeZone }: RowWords, value: unknown): string =>
  value
    ? `${formatDateTime(_.locale, String(value), { ...DAY, timeZone })} ${formatDateTime(_.locale, String(value), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone })}`
    : '—'

/** A saved day, which has no clock. */
export const day = ({ _ }: RowWords, value: unknown): string =>
  value ? formatDateTime(_.locale, String(value).slice(0, 10), { ...DAY, timeZone: 'UTC' }) : '—'

/** The start of a message, for one line of a table. */
export const excerpt = (value: unknown): string => {
  const line = String(value ?? '')
    .replace(/\s+/gu, ' ')
    .trim()
  return line.length > 140 ? `${line.slice(0, 139).trimEnd()}…` : line || '—'
}

export const words = (row: Row, key: string): string => String(row[key] ?? '')
