import type { Translator } from '@faifoapp/ketjs'
import type { Column } from '../../../../ui/page-kit.ts'
import { Notice, badge, code, inline, linkButton } from '../../../../ui/page-kit.ts'
import { person } from '../../../../ui/primitives.tsx'
import { guestName, stayLength } from './reservation.tsx'
import { dateTime, workflowTone } from './common.tsx'
import type { TemplateResult } from '@faifoapp/ketjs-view'

export type StayRow = {
  expectedArrivalTime?: string | null
  earlyArrivalRequested?: boolean
  version?: number | null
  balance?: string | null
  arrivalIssue?: string | null
  guaranteeValid?: boolean
  id: string
  code: string
  folioId: string
  propertyId: string
  reservationId?: string | null
  partnerId: string
  roomTypeId: string
  currentRoomId?: string | null
  bookingType: string
  checkIn: string
  checkOut: string
  adults: number
  children: number
  billingMode: string
  rate: string | number
  nextBillDate?: string | null
  state: string
  checkedInAt?: string | null
  checkedOutAt?: string | null
  partner?: { name?: string } | null
  roomType?: { name?: string } | null
  currentRoom?: { name?: string; code?: string } | null
  reservation?: { id?: string; code?: string } | null
  assignments?: StayAssignmentRow[]
  guests?: StayGuestRow[]
}

export type StayAssignmentRow = {
  id: string
  roomId: string
  roomTypeId: string
  startAt: string
  endAt?: string | null
  state: string
  reason?: string | null
  roomName?: string
}

export type StayGuestRow = {
  id: string
  partnerId?: string | null
  displayName: string
  primary: boolean
}

export type GuestDocumentRow = {
  id: string
  stayId?: string | null
  partnerId: string
  type: string
  numberLast4?: string | null
  fullName: string
  nationality?: string | null
  ocrState: string
  dateOfBirthPresent: boolean
}

/**
 * Still in the room after the hour they were due out.
 *
 * The front desk has said this since #358; the stay list is where somebody
 * looks across every stay rather than today's, and there it was invisible.
 */
export const overdue = (row: { state: string; checkOut: string }): boolean =>
  row.state === 'checked_in' && Date.parse(row.checkOut) < Date.now()

export const stayColumns = (_: Translator, locale: string, timezone: string): Array<Column<StayRow>> => [
  {
    key: 'code',
    label: _('hospitality_core.col.code'),
    cell: (row) =>
      linkButton({
        label: row.code,
        href: `/admin/hospitality/stays/${encodeURIComponent(row.id)}?lang=${encodeURIComponent(locale)}`,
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
    cell: (row) => badge(_(`hospitality_core.stayState.${row.state}`), workflowTone(row.state), row.state),
    kind: 'status',
    priority: 'primary',
  },
  {
    key: 'room',
    label: _('hospitality_core.col.room'),
    cell: (row) => row.currentRoom?.name ?? row.currentRoom?.code ?? '—',
  },
  {
    key: 'stay',
    label: _('hospitality_core.col.stayDates'),
    // The overdue mark rides with the dates because that is what it is about,
    // and it is only true of somebody who is still in the room.
    cell: (row) =>
      overdue(row)
        ? inline([
            stayLength(_, row, locale, timezone),
            badge(_('hospitality_core.stayState.overdue'), 'danger', 'overdue'),
          ])
        : stayLength(_, row, locale, timezone),
    kind: 'date',
  },
  {
    key: 'guests',
    label: _('hospitality_core.col.guests'),
    cell: (row) => String(row.adults + row.children),
    align: 'end',
    kind: 'number',
  },
]

export const stayAssignmentColumns = (
  _: Translator,
  locale: string,
  timezone: string,
): Array<Column<StayAssignmentRow>> => [
  {
    key: 'room',
    label: _('hospitality_core.stay.field.room'),
    cell: (row) => row.roomName ?? code(row.roomId),
    priority: 'primary',
  },
  {
    key: 'start',
    label: _('hospitality_core.stay.assignment.start'),
    cell: (row) => dateTime(row.startAt, locale, timezone),
    kind: 'date',
  },
  {
    key: 'end',
    label: _('hospitality_core.stay.assignment.end'),
    cell: (row) => (row.endAt ? dateTime(row.endAt, locale, timezone) : '—'),
    kind: 'date',
  },
  {
    key: 'reason',
    label: _('hospitality_core.stay.field.moveReason'),
    cell: (row) => row.reason || '—',
  },
  {
    key: 'state',
    label: _('hospitality_core.col.status'),
    cell: (row) =>
      badge(_(`hospitality_core.assignmentState.${row.state}`), workflowTone(row.state), row.state),
    kind: 'status',
  },
]

export const stayGuestColumns = (_: Translator): Array<Column<StayGuestRow>> => [
  {
    key: 'guest',
    label: _('hospitality_core.col.guest'),
    cell: (row) => person(row.displayName),
    kind: 'person',
    priority: 'primary',
  },
  {
    key: 'role',
    label: _('hospitality_core.stay.guest.role'),
    cell: (row) =>
      badge(
        row.primary ? _('hospitality_core.stay.guest.primary') : _('hospitality_core.stay.guest.companion'),
        row.primary ? 'positive' : 'neutral',
      ),
    kind: 'status',
  },
]

export const guestDocumentColumns = (_: Translator): Array<Column<GuestDocumentRow>> => [
  {
    key: 'name',
    label: _('hospitality_core.stay.document.fullName'),
    cell: (row) => person(row.fullName),
    kind: 'person',
    priority: 'primary',
  },
  {
    key: 'type',
    label: _('hospitality_core.stay.document.type'),
    cell: (row) => _(`hospitality_core.document.${row.type}`),
  },
  {
    key: 'number',
    label: _('hospitality_core.stay.document.number'),
    cell: (row) => (row.numberLast4 ? code(`•••• ${row.numberLast4}`) : '—'),
  },
  {
    key: 'nationality',
    label: _('hospitality_core.stay.document.nationality'),
    cell: (row) => row.nationality || '—',
  },
  {
    key: 'readiness',
    label: _('hospitality_core.stay.document.readiness'),
    cell: (row) =>
      badge(
        row.numberLast4 && row.dateOfBirthPresent
          ? _('hospitality_core.stay.document.ready')
          : _('hospitality_core.stay.document.attention'),
        row.numberLast4 && row.dateOfBirthPresent ? 'positive' : 'warning',
      ),
    kind: 'status',
  },
]

export const stayDetailFeedback = (
  _: Translator,
  status?: string | null,
  errors: readonly string[] = [],
): TemplateResult | null => {
  if (status === 'guest-added')
    return (
      <Notice
        title={_('hospitality_core.stay.feedback.guestAdded')}
        message={_('hospitality_core.stay.feedback.guestAddedHint')}
        tone="positive"
      />
    )
  if (status === 'room-moved')
    return (
      <Notice
        title={_('hospitality_core.stay.feedback.roomMoved')}
        message={_('hospitality_core.stay.feedback.roomMovedHint')}
        tone="positive"
      />
    )
  if (status === 'document-saved')
    return (
      <Notice
        title={_('hospitality_core.stay.feedback.documentSaved')}
        message={_('hospitality_core.stay.feedback.documentSavedHint')}
        tone="positive"
      />
    )
  if (errors.length)
    return <Notice title={_('hospitality_core.feedback.invalid')} message={errors.join(' ')} tone="danger" />
  return null
}
