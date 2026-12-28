import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { text } from '@faifoapp/ketjs'
import { runRoomCommand } from '../room-operations/read.ts'
import { closedHref } from '../room-operations/work.ts'
import { roomBoardView } from './page.tsx'
import { readRoomBoard } from './read.ts'

/** The room board. Its forms post the selected room's commands and come back to the same filtered board. */
export const hospitalityRequestHousekeepingRooms: RouteEntry =
  (ctx: ServeContext): Route =>
  async (requested, req) => {
    if (!['GET', 'POST'].includes(req.method ?? 'GET')) return text('GET or POST', { status: 405 })
    let url = requested
    let attempted: Record<string, string> | undefined
    let errors: readonly string[] = []
    if (req.method === 'POST') {
      attempted = await readForm(req)
      const roomId = url.searchParams.get('peek')
      const outcome = roomId ? await runRoomCommand(ctx, url, req, roomId, attempted) : undefined
      if (!outcome) return text('Unknown room operation', { status: 400 })
      if (outcome.ok) return seeOther(closedHref(url.pathname + url.search))
      errors = outcome.errors
      // The refused form opens again with what was typed. Reopening only asks to confirm, so the board says why.
      if (outcome.dialog !== 'reopen') {
        url = new URL(url)
        url.searchParams.set('dialog', outcome.dialog)
        if (attempted.kind) url.searchParams.set('kind', attempted.kind)
      }
    }
    return hospitalityClientPage(ctx, url, req, {
      title: 'hospitality_core.screen.housekeepingRooms.title',
      words: ['hospitality_core.'],
      view: roomBoardView,
      prepare: (_) => readRoomBoard(ctx, url, req, _, { errors, attempted }),
    })
  }
