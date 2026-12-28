import type { Ctx, Row } from '@faifoapp/ketjs'
import { minorText } from '../../account/money.ts'
import { ours } from '../scope.ts'
import { moneyMinor, scaleFor } from '../valuation.ts'
import { advance, bookDraft, moveTakenBackShipment, refuse, run, shipmentIn } from './delivery.ts'

/**
 * The seam a carrier connector books a parcel through. The parcel stays the one record of the delivery: the
 * connector keeps its own trips and tells Stock, by `carrierBookingId`, which of them carries the parcel now.
 * While one does, the parcel is not cancelled or returned by hand (`delivery.ts`).
 *
 * These are for trusted modules inside a function or job of theirs, never functions of their own: what may be
 * booked, and with whom, is the connector's to check first.
 */

/** What the parcel was before it was reserved, kept by the connector to give back if nothing was booked. */
export type CarrierBookingBefore = {
  state: string
  carrierId: string
  codMode: string | null
  trackingCode: string | null
  bookedDate: string | null
  shippingFee: string | null
  codFee: string | null
}

const textOrNull = (value: unknown) => (value == null ? null : String(value))

/** The number Stock gives a parcel when nobody typed the carrier's own (`GHN202600005`). */
const ownNumber = (carrier: Row | undefined, trackingCode: unknown) =>
  !trackingCode ||
  (carrier != null && new RegExp(`^${String(carrier.code)}\\d{4}\\d{5,}$`).test(String(trackingCode)))

/**
 * Holds a parcel for one carrier booking. A draft is booked with the carrier, a booked parcel moves to it, and
 * a failed one waits, still failed, to go out again with the carrier that has it, or with another once its
 * goods are back. A parcel another booking
 * holds, or one booked by hand with the carrier's own code, refuses.
 */
export async function reserveCarrierBooking(
  tx: Ctx,
  args: { id: string; bookingId: string; carrierId: string },
): Promise<Row> {
  return run(async () => {
    const row = await shipmentIn(tx, args.id, ['draft', 'booked', 'failed'])
    if (row.carrierBookingId) throw refuse('id', 'shipmentCarrierBooked')
    const before: CarrierBookingBefore = {
      state: String(row.state),
      carrierId: String(row.carrierId),
      codMode: textOrNull(row.codMode),
      trackingCode: textOrNull(row.trackingCode),
      bookedDate: textOrNull(row.bookedDate),
      shippingFee: textOrNull(row.shippingFee),
      codFee: textOrNull(row.codFee),
    }
    if (row.state === 'failed') {
      // Its goods left with this carrier: another takes it only once they are back.
      if (row.carrierId !== args.carrierId) {
        if (!row.goodsBackDate) throw refuse('carrierId', 'shipmentCarrierKept')
        await moveTakenBackShipment(tx, row, args.carrierId)
      }
    } else if (row.state === 'draft' || row.carrierId !== args.carrierId) {
      const carrier = (await ours(tx, 'stock.Carrier', { id: row.carrierId }))[0]
      if (row.state === 'booked' && !ownNumber(carrier, row.trackingCode))
        throw refuse('trackingCode', 'shipmentBookedByHand')
      await bookDraft(tx, row, { carrierId: args.carrierId }, await scaleFor(tx))
    } else {
      const carrier = (await ours(tx, 'stock.Carrier', { id: row.carrierId }))[0]
      if (!ownNumber(carrier, row.trackingCode)) throw refuse('trackingCode', 'shipmentBookedByHand')
    }
    const held = (await ours(tx, 'stock.Shipment', { id: args.id }))[0]!
    await advance(tx, held, { carrierBookingId: args.bookingId, trackingUrl: null })
    return { ok: true, id: args.id, before }
  })
}

const heldBy = async (tx: Ctx, args: { id: string; bookingId: string }) => {
  const row = (await ours(tx, 'stock.Shipment', { id: args.id }))[0]
  return row && row.carrierBookingId === args.bookingId ? row : null
}

/**
 * The carrier took the booking: its code, its tracking page and what it really charges, everything in one
 * amount. A parcel going out again costs its earlier trips too (`earlierFee`).
 */
export async function acceptCarrierBooking(
  tx: Ctx,
  args: {
    id: string
    bookingId: string
    trackingCode: string
    trackingUrl?: string | null
    fee: string
    earlierFee?: string
  },
): Promise<Row> {
  return run(async () => {
    const row = await heldBy(tx, args)
    if (!row) throw refuse('id', 'deliveryChanged')
    const scale = await scaleFor(tx)
    await advance(tx, row, {
      trackingCode: args.trackingCode,
      trackingUrl: args.trackingUrl ?? row.trackingUrl ?? null,
      shippingFee: minorText(moneyMinor(args.fee, scale) + moneyMinor(args.earlierFee ?? '0', scale), scale),
      codFee: minorText(0n, scale),
    })
    return { ok: true, id: row.id }
  })
}

/**
 * The booking no longer holds the parcel. With `before`, nothing was carried: a parcel that did not leave goes
 * back to what it was, its number and fee too, ready for another booking. A booking that let go already changes
 * nothing.
 */
export async function releaseCarrierBooking(
  tx: Ctx,
  args: { id: string; bookingId: string; before?: CarrierBookingBefore | null },
): Promise<Row> {
  return run(async () => {
    const row = await heldBy(tx, args)
    if (!row) return { ok: true, id: args.id }
    const back = args.before
    const waiting = row.state === 'booked' || (row.state === 'failed' && back?.state === 'failed')
    const restore = back && waiting ? { ...back, trackingUrl: null } : {}
    await advance(tx, row, { ...restore, carrierBookingId: null })
    return { ok: true, id: row.id }
  })
}
