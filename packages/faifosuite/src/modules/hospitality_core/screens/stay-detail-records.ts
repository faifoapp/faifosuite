import type { GuestDocumentRow, StayRow } from './shared/stay.tsx'
import type { RoomRow } from './shared/room.tsx'

/**
 * What the page of a stay without a reservation shows, and nothing else. The reads behind it return
 * whole records, a guest's email and phone among them, and the page's data reaches the browser as JSON.
 */
export const stayDetailRecords = (
  stay: StayRow,
  rooms: readonly RoomRow[],
  documents: readonly GuestDocumentRow[],
) => ({
  stay: {
    id: stay.id,
    code: stay.code,
    folioId: stay.folioId,
    propertyId: stay.propertyId,
    reservationId: stay.reservationId ?? null,
    partnerId: stay.partnerId,
    roomTypeId: stay.roomTypeId,
    currentRoomId: stay.currentRoomId ?? null,
    bookingType: stay.bookingType,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    billingMode: stay.billingMode,
    rate: stay.rate,
    nextBillDate: stay.nextBillDate ?? null,
    state: stay.state,
    partner: stay.partner ? { name: stay.partner.name } : null,
    roomType: stay.roomType ? { name: stay.roomType.name } : null,
    currentRoom: stay.currentRoom ? { name: stay.currentRoom.name, code: stay.currentRoom.code } : null,
    reservation: stay.reservation ? { code: stay.reservation.code } : null,
    assignments: (stay.assignments ?? []).map(
      ({ id, roomId, roomTypeId, startAt, endAt, state, reason }) => ({
        id,
        roomId,
        roomTypeId,
        startAt,
        endAt,
        state,
        reason,
      }),
    ),
    guests: (stay.guests ?? []).map(({ id, partnerId, displayName, primary }) => ({
      id,
      partnerId,
      displayName,
      primary,
    })),
  },
  rooms: rooms.map((room) => ({
    id: room.id,
    code: room.code,
    name: room.name,
    roomTypeId: room.roomTypeId,
    roomType: room.roomType ? { name: room.roomType.name } : null,
    active: room.active,
    status: room.status,
  })),
  documents: documents.map(
    ({ id, partnerId, type, numberLast4, fullName, nationality, ocrState, dateOfBirthPresent }) => ({
      id,
      partnerId,
      type,
      numberLast4,
      fullName,
      nationality,
      ocrState,
      dateOfBirthPresent,
    }),
  ),
})

export type StayDetailRecords = ReturnType<typeof stayDetailRecords>
