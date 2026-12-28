import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { RoomGuestAllocation } from '../../functions/room-guest-context.ts'
import { propertyTimezone } from '../request/common.tsx'
import type { CleaningTaskRow } from '../shared/housekeeping.tsx'
import type { RoomRow } from '../shared/room.tsx'
import { readRoomWork } from '../room-operations/read.ts'
import { hospitalityRecordBack, hospitalityScopedHref } from '../scoped-href.ts'
import type { RoomPageData } from './room.ts'

type Req = Parameters<Route>[1]

/** The guest in the room now, with a link to their booking for a reader who may open it. */
const readGuest = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  roomId: string,
): Promise<RoomPageData['guest']> => {
  if (!(await ctx.allows('hospitality_core.getRoomGuestContext', url, req))) return undefined
  const context = (await ctx.call('hospitality_core.getRoomGuestContext', { id: roomId }, url, req)) as {
    room: { id: string } | null
    allocations: RoomGuestAllocation[]
  }
  const occupant =
    context.room?.id === roomId ? context.allocations.find((item) => item.kind === 'occupied') : undefined
  if (!occupant) return undefined
  const [canReadBooking, move] = await Promise.all(
    ['getReservationWorkspace', 'moveRoom'].map((fn) => ctx.allows(`hospitality_core.${fn}`, url, req)),
  )
  if (!occupant.reservationId || !canReadBooking) return { name: occupant.guestName }
  const target = new URL(`/admin/hospitality/reservations/${encodeURIComponent(occupant.reservationId)}`, url)
  const back = new URL(url)
  for (const key of ['dialog', 'kind', 'status']) back.searchParams.delete(key)
  target.searchParams.set('returnTo', back.pathname + back.search)
  if (move) target.searchParams.set('dialog', 'move')
  return { name: occupant.guestName, href: hospitalityScopedHref(url, target.pathname + target.search), move }
}

/** Everything a room's page draws, or nothing for a room that is gone, retired or out of scope. */
export const readRoomPage = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  id: string,
  refused: { errors: readonly string[]; attempted?: Record<string, string> },
): Promise<RoomPageData | undefined> => {
  const room = (await ctx.call('hospitality_core.getHousekeepingRoom', { id }, url, req)) as RoomRow | null
  if (room?.active !== true) return undefined
  const [tasks, work, guest, canSetStatus, canAssign, timezone] = await Promise.all([
    ctx
      .allows('hospitality_core.listCleaningTasks', url, req)
      .then((allowed) =>
        allowed
          ? (ctx.call('hospitality_core.listCleaningTasks', { roomId: id, limit: 20 }, url, req) as Promise<
              CleaningTaskRow[]
            >)
          : [],
      ),
    readRoomWork(ctx, url, req, id, refused),
    readGuest(ctx, url, req, id),
    ctx.allows('hospitality_core.setRoomStatus', url, req),
    ctx.allows('hospitality_core.saveCleaningTask', url, req),
    propertyTimezone(ctx, room.propertyId, url, req),
  ])
  const block = work?.blocks[0]
  const board = `/admin/hospitality/housekeeping/rooms?property=${encodeURIComponent(room.propertyId)}`
  return {
    room: block ? { ...room, status: block.kind === 'ooo' ? 'out_of_order' : 'maintenance' } : room,
    tasks,
    timezone,
    address: url.pathname + url.search,
    back: hospitalityRecordBack(url.href, hospitalityScopedHref(url, board)),
    status: url.searchParams.get('status'),
    ...refused,
    ...(work ? { work } : {}),
    ...(guest ? { guest } : {}),
    canSetStatus,
    canAssign,
  }
}
