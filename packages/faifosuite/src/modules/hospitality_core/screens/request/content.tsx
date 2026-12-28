import type { PropertyRow } from '../shared/property.tsx'
import type { ContentImageRow, RoomTypeRow } from '../shared/room-type.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { hospitalityScopedHref } from '../scoped-href.ts'
import { text } from '@faifoapp/ketjs'

export type ContentSelection = {
  properties: PropertyRow[]
  roomTypes: RoomTypeRow[]
  propertyId: string | undefined
  roomTypeId: string | null
  target: string
}

export const contentSelection = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
): Promise<ContentSelection> => {
  const properties = (await ctx.call('hospitality_core.listProperties', {}, url, req)) as PropertyRow[]
  const requestedProperty = url.searchParams.get('property')?.trim()
  const propertyId = properties.some((row) => row.id === requestedProperty)
    ? requestedProperty
    : requestedProperty
      ? undefined
      : properties[0]?.id
  const roomTypes = propertyId
    ? ((await ctx.call('hospitality_core.listRoomTypes', { propertyId }, url, req)) as RoomTypeRow[])
    : []
  const requestedTarget = url.searchParams.get('target')?.trim() || 'property'
  const requestedRoomType = requestedTarget.startsWith('room_type:')
    ? requestedTarget.slice('room_type:'.length)
    : null
  const roomTypeId = roomTypes.some((row) => row.id === requestedRoomType) ? requestedRoomType : null
  return {
    properties,
    roomTypes,
    propertyId,
    roomTypeId,
    target: roomTypeId ? `room_type:${roomTypeId}` : 'property',
  }
}

export const contentQuery = (url: URL, selection: ContentSelection): string => {
  const query = new URLSearchParams()
  if (selection.propertyId) query.set('property', selection.propertyId)
  query.set('target', selection.target)
  const back = url.searchParams.get('returnTo')
  if (back) query.set('returnTo', back)
  return query.toString()
}

export const contentRedirect = (url: URL, selection: ContentSelection, status: 'saved' | 'invalid') => {
  const query = new URLSearchParams(contentQuery(url, selection))
  query.set('status', status)
  return seeOther(hospitalityScopedHref(url, `/admin/hospitality/content?${query.toString()}`))
}

export const contentImages = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  selection: ContentSelection,
): Promise<ContentImageRow[]> => {
  if (!selection.propertyId) return []
  return (await ctx.call(
    'hospitality_core.listContentImages',
    selection.roomTypeId ? { roomTypeId: selection.roomTypeId } : { propertyId: selection.propertyId },
    url,
    req,
  )) as ContentImageRow[]
}

export const moveContentImage = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  imageId: string,
  delta: number,
) => {
  if (req.method !== 'POST') return text('POST', { status: 405 })
  const form = await readForm(req)
  const selection = await contentSelection(ctx, url, req)
  const images = await contentImages(ctx, url, req, selection)
  const index = images.findIndex((image) => image.id === imageId)
  if (index < 0) return text('Image not found', { status: 404 })
  const destination = index + delta
  if (destination >= 0 && destination < images.length) {
    const ids = images.map((image) => image.id)
    ;[ids[index], ids[destination]] = [ids[destination]!, ids[index]!]
    const result = (await ctx.call(
      'hospitality_core.reorderContentImages',
      {
        ...(selection.roomTypeId
          ? { roomTypeId: selection.roomTypeId }
          : { propertyId: selection.propertyId }),
        ids,
        expectedPropertyVersion: Number(form.expectedPropertyVersion ?? -1),
        requestKey: form.requestKey,
      },
      url,
      req,
    )) as { ok: boolean }
    if (!result.ok) return contentRedirect(url, selection, 'invalid')
  }
  return contentRedirect(url, selection, 'saved')
}
