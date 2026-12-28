import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import { operationErrors } from '../request/common.tsx'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { text } from '@faifoapp/ketjs'
import type { OperationResult } from '../request/common.tsx'
import { runRoomCommand } from '../room-operations/read.ts'
import { closedHref, pageUrl } from '../room-operations/work.ts'
import { roomPageView } from './page.tsx'
import { readRoomPage } from './read.ts'

type Req = Parameters<Route>[1]
type Refused = { errors: readonly string[]; attempted?: Record<string, string> }

const answer = async (ctx: ServeContext, url: URL, req: Req, id: string, refused: Refused) => {
  const page = await readRoomPage(ctx, url, req, id, refused)
  if (!page) return text('Not found', { status: 404 })
  const _ = ctx.translate(ctx.localeOf(url, req))
  return hospitalityClientPage(ctx, url, req, {
    title: _('hospitality_core.housekeeping.rooms.detail.title', { code: page.room.code }),
    translate: false,
    words: ['hospitality_core.'],
    view: roomPageView,
    prepare: () => page,
  })
}

/** One room as housekeeping sees it. Its forms post the room's commands, or its status without them. */
export const hospitalityRequestHousekeepingRoomsId: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const id = params.id!
    if (req.method === 'GET') return answer(ctx, url, req, id, { errors: [] })
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    const form = await readForm(req)
    const done = pageUrl(closedHref(url.pathname + url.search))
    done.searchParams.set('status', 'updated')

    const outcome = await runRoomCommand(ctx, url, req, id, form)
    if (outcome?.ok) return seeOther(done.pathname + done.search)
    if (outcome) {
      const refused = new URL(url)
      // A form with something typed in it opens again, holding what was typed.
      if (['block', 'fail'].includes(outcome.dialog)) {
        refused.searchParams.set('dialog', outcome.dialog)
        if (form.kind) refused.searchParams.set('kind', form.kind)
      }
      return answer(ctx, refused, req, id, { errors: outcome.errors, attempted: form })
    }

    if (form.operation !== 'set-status') return text('unknown action', { status: 400 })
    const result = (await ctx.call(
      'hospitality_core.setRoomStatus',
      {
        id,
        expectedStatus: form.expectedStatus?.trim() || undefined,
        status: form.status?.trim() || '',
        note: form.note?.trim() || undefined,
      },
      url,
      req,
    )) as OperationResult
    if (!result.ok)
      return answer(ctx, url, req, id, { errors: operationErrors(ctx, url, req, result), attempted: form })
    const lang = url.searchParams.get('lang')?.trim() || form.lang?.trim()
    if (lang) done.searchParams.set('lang', lang)
    return seeOther(done.pathname + done.search)
  }
