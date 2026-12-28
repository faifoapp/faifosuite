import { operationErrors } from './request/common.tsx'
import { readForm, seeOther } from '../../backend/forms.ts'
import { renderRoomDetail } from './request/room.tsx'
import { text } from '@faifoapp/ketjs'
import type { OperationResult } from './request/common.tsx'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { hospitalityScopedHref } from './scoped-href.ts'

export const hospitalityRequestRoomsIdArchive: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (!(await ctx.allows('hospitality_core.archiveRoom', url, req)))
      return text('Forbidden', { status: 403 })
    const form = await readForm(req)
    const active = form.action === 'restore'
    const result = (await ctx.call(
      'hospitality_core.archiveRoom',
      {
        id: params.id,
        active,
        expectedVersion: Number(form.expectedVersion ?? 0),
        requestKey: form.requestKey,
      },
      url,
      req,
    )) as OperationResult
    if (!result.ok) return renderRoomDetail(ctx, url, req, params.id, operationErrors(ctx, url, req, result))
    const query = new URLSearchParams({
      status: active ? 'restored' : 'archived',
      lang: ctx.localeOf(url, req),
    })
    return seeOther(
      hospitalityScopedHref(
        url,
        `/admin/hospitality/rooms/${encodeURIComponent(params.id)}?${query.toString()}`,
      ),
    )
  }
