import type { Translator } from '@faifoapp/ketjs'
import { BOOKING_PROVIDERS } from '../../types.ts'
import { calendarDate, dateTime, workflowTone } from './common.tsx'
import type { Column } from '../../../../ui/page-kit.ts'
import { badge, code, formatMoney, linkButton } from '../../../../ui/page-kit.ts'
import { person } from '../../../../ui/primitives.tsx'

export const providerName = (_: Translator, provider: string): string =>
  BOOKING_PROVIDERS.includes(provider as (typeof BOOKING_PROVIDERS)[number])
    ? _(`hospitality_core.provider.${provider}`)
    : provider.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())

export type ReservationRow = {
  version?: number | null
  id: string
  code: string
  partnerId: string
  provider: string
  roomTypeId: string
  bookingType: string
  checkIn: string
  checkOut: string
  adults: number
  children: number
  amountTotal: string | number
  state: string
  partner?: { name?: string } | null
  roomType?: { name?: string } | null
}

export const guestName = (row: { partnerId: string; partner?: { name?: string } | null }): string =>
  row.partner?.name ?? row.partnerId

/**
 * How long the guest is booked for, in the unit their booking is priced in.
 *
 * Two date columns made a reader subtract to learn the one number that decides
 * the price and the room-night, and calling every span "nights" would be wrong
 * for a booking sold by the hour.
 */
export const stayLength = (
  _: Translator,
  row: { bookingType: string; checkIn: string; checkOut: string },
  locale: string,
  timezone: string,
): string => {
  // The clock matters for a room sold by the hour. For a nightly stay both ends
  // are the property's own check-in and check-out times, the same on every row,
  // so printing them costs a line of wrapping and says nothing.
  const at = row.bookingType === 'hourly' ? dateTime : calendarDate
  const span = `${at(row.checkIn, locale, timezone)} – ${at(row.checkOut, locale, timezone)}`
  const ms = Date.parse(row.checkOut) - Date.parse(row.checkIn)
  if (!Number.isFinite(ms) || ms <= 0) return span
  const unit = { nightly: 86_400_000, hourly: 3_600_000, weekly: 604_800_000, monthly: 2_592_000_000 }[
    row.bookingType
  ]
  if (!unit) return span
  return `${span} · ${_(`hospitality_core.duration.${row.bookingType}`, { count: Math.max(1, Math.round(ms / unit)) })}`
}

export const reservationColumns = (
  _: Translator,
  locale: string,
  timezone: string,
): Array<Column<ReservationRow>> => [
  {
    key: 'code',
    label: _('hospitality_core.col.code'),
    cell: (row) =>
      linkButton({
        label: row.code,
        href: `/admin/hospitality/reservations/${encodeURIComponent(row.id)}?lang=${encodeURIComponent(locale)}`,
        variant: 'tertiary',
        size: 'compact',
      }),
    kind: 'identifier',
  },
  {
    key: 'guest',
    label: _('hospitality_core.col.guest'),
    cell: (row) => person(guestName(row)),
    kind: 'person',
    priority: 'primary',
  },
  {
    key: 'status',
    label: _('hospitality_core.col.status'),
    cell: (row) =>
      badge(_(`hospitality_core.reservationState.${row.state}`), workflowTone(row.state), row.state),
    kind: 'status',
    priority: 'primary',
  },
  {
    key: 'provider',
    label: _('hospitality_core.col.provider'),
    cell: (row) => badge(providerName(_, row.provider), 'neutral'),
    kind: 'status',
  },
  {
    key: 'roomType',
    label: _('hospitality_core.col.roomType'),
    cell: (row) => row.roomType?.name ?? code(row.roomTypeId),
  },
  {
    key: 'stay',
    label: _('hospitality_core.col.stayDates'),
    cell: (row) => stayLength(_, row, locale, timezone),
    kind: 'date',
  },
  {
    key: 'amount',
    label: _('hospitality_core.col.amount'),
    cell: (row) => formatMoney(_, row.amountTotal),
    align: 'end',
    kind: 'currency',
  },
]
