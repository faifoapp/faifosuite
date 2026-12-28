import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { RecordContextEnvelope } from '../../../../ui/client/record-runtime.tsx'
import { formatDateTime } from '../../../../ui/date-format.ts'
import { formatNumber } from '../../../../ui/number-format.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { dayRange } from '../../../hr_backend/screens/leaves/components/columns.ts'
import { addDays, todayIn } from '../../../hr_backend/screens/roster/week.ts'
import { workHours } from '../../../hr_backend/screens/shared/hours.ts'
import { branchChoices, langOf, recordWords, type Req } from '../../../hr_backend/screens/shared/request.ts'
import type { MyWorkData } from './types.ts'

const READS = [
  'hr.employee.myProfile',
  'attendance.clock.mine',
  'attendance.session.mine',
  'hr.schedule.mine',
  'hr.leave.mine',
] as const

/** The page is one person's whole working record, so it needs every read it is made of. */
export const mayReadMyWork = async (ctx: ServeContext, url: URL, req: Req): Promise<boolean> =>
  (await Promise.all(READS.map((fn) => ctx.allows(fn, url, req)))).every(Boolean)

/** The first and last day of the month it is now where the employee works. */
const monthOf = (timezone: string): { dateFrom: string; dateTo: string } => {
  const dateFrom = `${todayIn(timezone).slice(0, 7)}-01`
  return { dateFrom, dateTo: addDays(`${addDays(dateFrom, 31).slice(0, 7)}-01`, -1) }
}

/** The signed-in employee's clock, shifts, attendance and leave. */
export const readMyWork = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
): Promise<RecordContextEnvelope<MyWorkData>> => {
  const lang = langOf(ctx, url, req)
  const profile = (await ctx.call('hr.employee.myProfile', {}, url, req)) as AnyRow | null
  const timeZone = String(profile?.timezone ?? ctx.config.defaultTimezone)
  const [clock, sessions, shifts, leaves, branches, messages, punch, leave] = await Promise.all([
    ctx.call('attendance.clock.mine', {}, url, req) as Promise<AnyRow>,
    ctx.call('attendance.session.mine', { currentMonth: true }, url, req) as Promise<AnyRow[]>,
    ctx.call('hr.schedule.mine', monthOf(timeZone), url, req) as Promise<AnyRow[]>,
    ctx.call('hr.leave.mine', {}, url, req) as Promise<AnyRow[]>,
    branchChoices(ctx, url, req, ctx.translate(lang)),
    recordWords(ctx, req, lang, ['attendance_backend.', 'attendance.error.', 'hr.error.']),
    ctx.allows('attendance.punch.self', url, req),
    ctx.allows('hr.leave.request', url, req),
  ])
  const branch = (id: unknown): string => branches.find((choice) => choice.value === id)?.label ?? String(id)
  const startOf = (row: AnyRow) => row.correctedStartAt ?? row.startAt
  const data: MyWorkData = {
    lang,
    profile: profile && {
      name: `${String(profile.code)} · ${String(profile.name)}`,
      branch: branch(profile.homeBranchId),
      timezone: timeZone,
    },
    clock: {
      on: clock.onClock === true,
      since: clock.startAt
        ? formatDateTime(lang, String(clock.startAt), {
            dateStyle: 'short',
            timeStyle: 'short',
            timeZone,
          })
        : null,
      branch: clock.branchId ? branch(clock.branchId) : null,
    },
    shifts: [...shifts]
      .sort((left, right) => String(left.startAt).localeCompare(String(right.startAt)))
      .map((shift) => ({
        id: String(shift.id),
        ...workHours(lang, {
          startAt: shift.startAt,
          stopAt: shift.stopAt,
          timeZone: String(shift.timezone),
          localDate: shift.localDate,
        }),
      })),
    sessions: [...sessions]
      .sort((left, right) => String(startOf(right)).localeCompare(String(startOf(left))))
      .map((session) => ({
        id: String(session.id),
        ...workHours(lang, {
          startAt: startOf(session),
          stopAt: session.correctedStopAt ?? session.stopAt,
          timeZone,
        }),
        state: String(session.state),
      })),
    leaves: [...leaves]
      .sort((left, right) => String(right.dateFrom).localeCompare(String(left.dateFrom)))
      .map((row) => ({
        id: String(row.id),
        leaveType: String(row.leaveTypeId),
        dates: dayRange(lang, String(row.dateFrom), String(row.dateTo)),
        days: formatNumber(lang, String(row.requestedDays), 1),
        state: String(row.state),
      })),
    permissions: { punch: punch && Boolean(profile), leave: leave && Boolean(profile) },
  }
  return { data, messages }
}

export const myWorkContext =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await mayReadMyWork(ctx, url, req))) return text('Forbidden', { status: 403 })
    return json(await readMyWork(ctx, url, req))
  }
