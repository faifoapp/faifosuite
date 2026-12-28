import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { markupOf } from '../../../../ui/markup-data.ts'
import { recordModalClosedHref } from '../../../../ui/record-islands.tsx'
import { relationControl, relationLabels } from '../../../backend/relation-select.ts'
import { readRoomWork } from '../room-operations/read.ts'
import { hospitalityExecutionFields, hospitalityScopedHref } from '../scoped-href.ts'
import type { RoomBoard, RoomBoardPageData, RoomGuests } from './board.ts'

type Req = Parameters<Route>[1]
type Refused = { errors: readonly string[]; attempted?: Record<string, string> }

/** The guests of the selected room, each with the one step this reader may take with them. */
const readGuests = async (
  ctx: ServeContext,
  source: URL,
  req: Req,
  roomId: string,
): Promise<RoomGuests | undefined> => {
  if (!(await ctx.allows('hospitality_core.getRoomGuestContext', source, req))) return undefined
  const guests = (await ctx.call(
    'hospitality_core.getRoomGuestContext',
    { id: roomId },
    source,
    req,
  )) as RoomGuests & { room: { id: string } | null }
  if (guests.room?.id !== roomId) return undefined
  const [canReadBooking, canMove, canRelease] = await Promise.all(
    ['getReservationWorkspace', 'moveRoom', 'releaseRoomHold'].map((fn) =>
      ctx.allows(`hospitality_core.${fn}`, source, req),
    ),
  )
  return {
    partial: guests.partial,
    allocations: guests.allocations.map((item) => {
      if (!item.reservationId || !canReadBooking) return item
      const target = new URL(
        `/admin/hospitality/reservations/${encodeURIComponent(item.reservationId)}`,
        source,
      )
      target.searchParams.set('returnTo', recordModalClosedHref(source))
      const move = item.kind === 'occupied' && canMove
      if (move) target.searchParams.set('dialog', 'move')
      return {
        ...item,
        href: hospitalityScopedHref(source, target.pathname + target.search),
        action: move ? 'move' : item.kind === 'arrival' && canRelease ? 'review' : 'view',
      }
    }),
  }
}

const readPickers = async (ctx: ServeContext, url: URL, req: Req, _: Translator, board: RoomBoard) => {
  const scope = new URLSearchParams(
    Object.entries(hospitalityExecutionFields(url)).flatMap(([key, value]) =>
      [value].flat().map((one) => [key, one]),
    ),
  )
  const picker = async (
    name: string,
    fn: string,
    label: string,
    value: string | null,
    options: { value: string; label: string }[],
    listInput = {},
  ) =>
    markupOf(
      await relationControl(ctx, url, req, `board-${name}`, {
        name,
        ariaLabel: label,
        value,
        options,
        labels: relationLabels(_, label),
        disabled: !(await ctx.allows(`hospitality_core.${fn}`, url, req)),
        manager: {
          listFunction: `hospitality_core.${fn}`,
          listInput,
          searchInDropdown: true,
          requestQuery: scope.toString(),
          limit: 20,
          resolveParam: 'id',
          idField: 'id',
          labelField: 'name',
        },
      }),
    ) ?? ''
  const { property } = board
  const [propertyPicker, floorPicker] = await Promise.all([
    picker(
      'property',
      'lookupProperties',
      _('hospitality_core.menu.properties'),
      property?.id ?? null,
      property ? [{ value: property.id, label: property.name }] : [],
    ),
    picker('floor', 'lookupFloors', _('hospitality_core.board.floor'), board.query.floorId ?? null, [], {
      propertyId: property?.id,
    }),
  ])
  return { property: propertyPicker, floor: floorPicker }
}

/** Everything the room board draws, read under the reader's own rights. */
export const readRoomBoard = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  refused: Refused,
): Promise<RoomBoardPageData> => {
  const board = (await ctx.call(
    'hospitality_core.getRoomBoard',
    {
      propertyId: url.searchParams.get('property') || undefined,
      floorId: url.searchParams.get('floor') || undefined,
      state: url.searchParams.get('state') || undefined,
      q: url.searchParams.get('q') || undefined,
      peek: url.searchParams.get('peek') || undefined,
      page: Math.max(1, Math.trunc(Number(url.searchParams.get('page')) || 1)),
    },
    url,
    req,
  )) as RoomBoard
  const source = new URL(url)
  if (board.property) source.searchParams.set('property', board.property.id)
  const { selected } = board
  const [pickers, guests, work, canAssign] = await Promise.all([
    readPickers(ctx, url, req, _, board),
    selected ? readGuests(ctx, source, req, selected.id) : undefined,
    selected ? readRoomWork(ctx, url, req, selected.id, refused, source.pathname + source.search) : undefined,
    selected ? ctx.allows('hospitality_core.saveCleaningTask', url, req) : false,
  ])
  return {
    board,
    address: source.pathname + source.search,
    pickers,
    scope: hospitalityExecutionFields(url),
    ...(guests ? { guests } : {}),
    ...(work ? { work } : {}),
    errors: refused.errors,
    canAssign,
  }
}
