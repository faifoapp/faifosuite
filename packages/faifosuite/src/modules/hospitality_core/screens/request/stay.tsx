import type { Route, ServeContext } from '@faifoapp/ketjs'
import { text } from '@faifoapp/ketjs'
import { propertyTimezone } from './common.tsx'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import type { GuestDocumentRow, StayRow } from '../shared/stay.tsx'
import type { RoomRow } from '../shared/room.tsx'
import { guestPicker } from './reservation.tsx'
import { stayDetailView } from '../stay-detail.tsx'
import { stayDetailRecords } from '../stay-detail-records.ts'
import { markupOf } from '../../../../ui/markup-data.ts'
import { randomUUID } from 'node:crypto'

const stayDetailWords = [
  'hospitality_core.assignmentState.',
  'hospitality_core.billing.',
  'hospitality_core.bookingType.',
  'hospitality_core.col.',
  'hospitality_core.document.',
  'hospitality_core.feedback.',
  'hospitality_core.gender.',
  'hospitality_core.reservation.field.',
  'hospitality_core.reservation.value.',
  'hospitality_core.stay.',
  'hospitality_core.stayState.',
]

export const renderStayDetail = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
  errors: readonly string[] = [],
) => {
  const stay = (await ctx.call('hospitality_core.getStay', { id }, url, req)) as StayRow | null
  if (!stay) return text('Not found', { status: 404 })
  const [rooms, documents] = (await Promise.all([
    ctx.call('hospitality_core.listRooms', { propertyId: stay.propertyId, includeArchived: true }, url, req),
    ctx.call('hospitality_core.listGuestDocuments', { stayId: stay.id }, url, req),
  ])) as [RoomRow[], GuestDocumentRow[]]
  const timezone = await propertyTimezone(ctx, stay.propertyId, url, req)
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  const partnerPicker = await guestPicker(ctx, url, req, _, {
    id: 'stay-guest',
    label: _('hospitality_core.stay.field.linkedPartner'),
    of: { stayId: stay.id },
  })
  return hospitalityClientPage(ctx, url, req, {
    title: _('hospitality_core.stay.detail.title', { code: stay.code }),
    translate: false,
    words: stayDetailWords,
    view: stayDetailView,
    prepare: () => ({
      ...stayDetailRecords(stay, rooms, documents),
      partnerControl: markupOf(partnerPicker),
      path: url.pathname + url.search,
      documentId: randomUUID(),
      locale: lang,
      timezone,
      status: url.searchParams.get('status'),
      errors,
    }),
  })
}
