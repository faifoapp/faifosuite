import type { RoomDetail, RoomFormValues, RoomRow } from '../shared/room.tsx'
import { integer } from './common.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { PropertyRow } from '../shared/property.tsx'
import type { RoomTypeRow } from '../shared/room-type.tsx'
import type { BuildingRow, FloorRow } from '../shared/location.tsx'
import { hospitalityAdminPage as adminPage } from '../hospitality-admin-page.tsx'
import { roomsScreen } from '../rooms.tsx'
import { text } from '@faifoapp/ketjs'
import { roomDetailScreen } from '../room-detail.tsx'

export const roomFormValues = (
  id: string,
  form: Record<string, string>,
  current: RoomDetail | null = null,
): RoomFormValues => ({
  id,
  expectedVersion: Number(form.expectedVersion ?? 0),
  requestKey: form.requestKey,
  propertyId: form.propertyId?.trim() ?? current?.propertyId ?? '',
  roomTypeId: form.roomTypeId?.trim() ?? current?.roomTypeId ?? '',
  buildingId: form.buildingId?.trim() || null,
  floorId: form.floorId?.trim() || null,
  code: form.code?.trim() ?? current?.code ?? '',
  name: form.name?.trim() ?? current?.name ?? '',
  capacity: integer(form.capacity, current?.capacity ?? 1),
})

export const defaultRoomValues = (id: string, propertyId: string, roomTypeId: string): RoomFormValues => ({
  id,
  propertyId,
  roomTypeId,
  buildingId: null,
  floorId: null,
  code: '',
  name: '',
  capacity: 2,
})

export const roomOptions = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  propertyId: string | undefined,
  includeArchived = false,
): Promise<{
  properties: PropertyRow[]
  propertyId?: string
  roomTypes: RoomTypeRow[]
  buildings: BuildingRow[]
  floors: FloorRow[]
}> => {
  const properties = (await ctx.call(
    'hospitality_core.listProperties',
    includeArchived ? { includeArchived: true } : {},
    url,
    req,
  )) as PropertyRow[]
  const selected = properties.some((row) => row.id === propertyId) ? propertyId : properties[0]?.id
  if (!selected) return { properties, propertyId: undefined, roomTypes: [], buildings: [], floors: [] }
  const [roomTypes, buildings, floors] = (await Promise.all([
    ctx.call(
      'hospitality_core.listRoomTypes',
      { propertyId: selected, includeArchived: includeArchived || undefined },
      url,
      req,
    ),
    ctx.call(
      'hospitality_core.listBuildings',
      { propertyId: selected, includeArchived: includeArchived || undefined },
      url,
      req,
    ),
    ctx.call(
      'hospitality_core.listFloors',
      { propertyId: selected, includeArchived: includeArchived || undefined },
      url,
      req,
    ),
  ])) as [RoomTypeRow[], BuildingRow[], FloorRow[]]
  return { properties, propertyId: selected, roomTypes, buildings, floors }
}

export const renderRooms = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  errors: readonly string[] = [],
  draft?: Record<string, string>,
) => {
  const requestedProperty = url.searchParams.get('property')?.trim() || undefined
  const options = await roomOptions(ctx, url, req, requestedProperty)
  const [rows, buildings, floors] = options.propertyId
    ? ((await Promise.all([
        ctx.call('hospitality_core.listRooms', { propertyId: options.propertyId }, url, req),
        ctx.call(
          'hospitality_core.listBuildings',
          { propertyId: options.propertyId, includeArchived: true },
          url,
          req,
        ),
        ctx.call(
          'hospitality_core.listFloors',
          { propertyId: options.propertyId, includeArchived: true },
          url,
          req,
        ),
      ])) as [RoomRow[], BuildingRow[], FloorRow[]])
    : [[], [], []]
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  return adminPage(ctx, url, req, {
    title: 'hospitality_core.screen.rooms.title',
    body: async (_, frame) =>
      roomsScreen(
        _,
        {
          rows,
          ...options,
          buildings,
          floors,
          draft,
          sourceHref: url.toString(),
          canSaveBuilding: await ctx.allows('hospitality_core.saveBuilding', url, req),
          canSaveFloor: await ctx.allows('hospitality_core.saveFloor', url, req),
          canCreateRoom: await ctx.allows('hospitality_core.saveRoom', url, req),
        },
        lang,
        frame,
        url.searchParams.get('status'),
        errors,
      ),
  })
}

export const renderRoomDetail = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
  errors: readonly string[] = [],
  attempted?: RoomFormValues,
) => {
  const room = (await ctx.call('hospitality_core.getRoom', { id }, url, req)) as RoomDetail | null
  if (!room) return text('Not found', { status: 404 })
  const options = await roomOptions(ctx, url, req, room.propertyId, true)
  const lang = ctx.localeOf(url, req)
  const capabilities = {
    save: await ctx.allows('hospitality_core.saveRoom', url, req),
    archive: await ctx.allows('hospitality_core.archiveRoom', url, req),
    housekeeping: await ctx.allows('hospitality_core.getHousekeepingRoom', url, req),
  }
  return adminPage(ctx, url, req, {
    title: room.name,
    translate: false,
    body: (_, frame) =>
      roomDetailScreen(
        ctx.translate(lang),
        room,
        attempted ?? room,
        options.properties,
        options.roomTypes,
        options.buildings,
        options.floors,
        lang,
        frame,
        url.searchParams.get('status'),
        errors,
        capabilities,
      ),
  })
}
