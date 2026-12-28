import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../../ui/date-format.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { workHours } from '../shared/hours.ts'
import { langOf, recordWords } from '../shared/request.ts'
import type { RosterData, RosterShift } from './types.ts'
import { addDays, mondayOf } from './week.ts'

const LIST = 'hr.roster.manageList'

const shiftView =
  (lang: 'vi' | 'en') =>
  (shift: AnyRow): RosterShift => ({
    id: String(shift.id),
    employee: String(shift.employeeName ?? shift.employeeId),
    ...workHours(lang, {
      startAt: shift.startAt,
      stopAt: shift.stopAt,
      timeZone: String(shift.timezone),
      localDate: shift.localDate,
    }),
  })

/** One branch's week, for whoever may manage rosters. */
export const rosterContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(LIST, url, req))) return text('Forbidden', { status: 403 })
    const split = params.id!.lastIndexOf(':')
    const branchId = params.id!.slice(0, split)
    const weekStart = params.id!.slice(split + 1)
    if (split < 1 || mondayOf(weekStart) !== weekStart) return text('Not found', { status: 404 })
    const lang = langOf(ctx, url, req)
    const [rows, generate, publish, reopen] = await Promise.all([
      ctx.call(LIST, { branchId, weekStart }, url, req) as Promise<AnyRow[]>,
      ctx.allows('hr.roster.generate', url, req),
      ctx.allows('hr.roster.managePublish', url, req),
      ctx.allows('hr.roster.manageReopen', url, req),
    ])
    const roster = rows[0]
    const published = roster?.state === 'published'
    const day = (value: string) =>
      formatDateTime(lang, value, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
    const data: RosterData = {
      lang,
      branchId,
      weekStart,
      weekLabel: `${day(weekStart)} – ${day(addDays(weekStart, 6))}`,
      roster: roster
        ? { id: String(roster.id), state: String(roster.state), version: Number(roster.version) }
        : null,
      shifts: [...((roster?.shifts as AnyRow[] | undefined) ?? [])]
        .sort(
          (left, right) =>
            String(left.startAt).localeCompare(String(right.startAt)) ||
            String(left.employeeName).localeCompare(String(right.employeeName)),
        )
        .map(shiftView(lang)),
      permissions: {
        generate: generate && !published,
        publish: publish && Boolean(roster) && !published,
        reopen: reopen && published,
      },
    }
    return json({ data, messages: await recordWords(ctx, req, lang) })
  }
