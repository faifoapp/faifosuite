import { operationErrors } from './request/common.tsx'
import { readForm, seeOther } from '../../backend/forms.ts'
import { renderRoomDetail, roomFormValues } from './request/room.tsx'
import { text } from '@faifoapp/ketjs'
import type { OperationResult } from './request/common.tsx'
import type { RoomDetail } from './shared/room.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { hospitalityScopedHref } from './scoped-href.ts'
import { cataloguePageRequest } from './catalogue-record/answer.ts'

export const hospitalityRequestRoomsId: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method === 'GET')
      return !url.searchParams.has('confirm') &&
        (await ctx.allows('hospitality_core.getRoomRecord', url, req))
        ? cataloguePageRequest(ctx, url, req, params.id, 'room')
        : renderRoomDetail(ctx, url, req, params.id)
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows('hospitality_core.saveRoom', url, req))) return text('Forbidden', { status: 403 })
    const current = (await ctx.call(
      'hospitality_core.getRoom',
      { id: params.id },
      url,
      req,
    )) as RoomDetail | null
    if (!current) return text('Not found', { status: 404 })
    const form = await readForm(req)
    const values = roomFormValues(params.id, form, current)
    const result = (await ctx.call('hospitality_core.saveRoom', values, url, req)) as OperationResult
    if (!result.ok)
      return renderRoomDetail(ctx, url, req, params.id, operationErrors(ctx, url, req, result), values)
    const query = new URLSearchParams({ status: 'saved', lang: ctx.localeOf(url, req) })
    return seeOther(hospitalityScopedHref(url, `${url.pathname}?${query.toString()}`))
  }
