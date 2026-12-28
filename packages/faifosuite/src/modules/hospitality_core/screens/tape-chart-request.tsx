import type { RouteEntry } from '@faifoapp/ketjs'
import { hospitalityClientPage } from './hospitality-admin-page.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { roomPlanPage, roomPlanView } from './tape-chart.tsx'
import type { RoomPlanFrame } from './tape-chart.tsx'

/** The room plan's frame; every room and stay is read by its islands in the browser. */
export const hospitalityRequestTapeChart: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    const locale = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
    const allows = (fn: string) => ctx.allows(fn, url, req)
    // Unguarded: a reader the plan is not for is refused the page, as before.
    const plan = (await ctx.call(
      'hospitality_core.getRoomPlanFrame',
      { ...(url.searchParams.get('property') ? { propertyId: url.searchParams.get('property') } : {}) },
      url,
      req,
    )) as RoomPlanFrame
    const finance = await allows('hospitality_billing.getReservationGuaranteeContext')
    // The same gates as the front desk's header: booking ahead, and a walk-in that also takes the
    // guests' declarations, a guarantee and the arrival in one step.
    const book = await allows('hospitality_billing.confirmDeskBooking')
    const checkIn = await allows('hospitality_core.checkIn')
    const may = {
      book,
      walkIn:
        book &&
        checkIn &&
        (await allows('hospitality_core.declareArrivalGuests')) &&
        ((await allows('hospitality_billing.takeReservationGuarantee')) ||
          (await allows('hospitality_billing.setReservationGuarantee'))),
      checkIn,
      checkout: await allows('hospitality_core.checkOut'),
      move: await allows('hospitality_core.moveRoom'),
      amend: await allows('hospitality_core.amendReservation'),
      deposit: finance && (await allows('hospitality_billing.takeReservationGuarantee')),
      guarantee: finance && (await allows('hospitality_billing.setReservationGuarantee')),
      payment: await allows('hospitality_billing.recordFolioPayment'),
      folio: await allows('hospitality_core.getFolioWorkspace'),
      room: await allows('hospitality_core.getRoomBoard'),
      balance: await allows('hospitality_billing.getFolioDue'),
    }
    return hospitalityClientPage(ctx, url, req, {
      title: 'hospitality_core.screen.tapeChart.title',
      words: ['hospitality_core.screen.tapeChart.', 'hospitality_core.roomPlan.'],
      view: roomPlanView,
      prepare: (_) => roomPlanPage({ url, locale, plan, may }, _),
    })
  }
